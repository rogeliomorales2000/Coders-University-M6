export type SqlOperationType = 'SELECT' | 'DML' | 'DDL' | 'OTHER';

export interface SqlPolicyResult {
  allowed: boolean;
  operationType: SqlOperationType;
  riskLevel: 'low' | 'medium' | 'high';
  requiresConfirmation: boolean;
  reason?: string;
  normalized: string;
}

const BLOCKED_OBJECTS = [
  'users',
  'api_keys',
  'mcp_servers',
  'personal_sql_audit_logs',
];

const DDL_RE =
  /^\s*(create|alter|drop|truncate|reindex|vacuum|comment\s+on|grant|revoke)\b/i;
const DML_WRITE_RE = /^\s*(insert|update|delete|merge)\b/i;
const SELECT_RE = /^\s*(select|with)\b/i;

function stripStringsAndComments(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--.*$/gm, ' ')
    .replace(/'(?:''|[^'])*'/g, "''")
    .replace(/"(?:[^"])*"/g, '""');
}

function hasMultipleStatements(sql: string): boolean {
  const stripped = stripStringsAndComments(sql)
    .trim()
    .replace(/;+\s*$/g, '');
  return stripped.includes(';');
}

function touchesBlockedObject(sql: string): string | null {
  const lower = stripStringsAndComments(sql).toLowerCase();
  for (const name of BLOCKED_OBJECTS) {
    const re = new RegExp(`\\b${name}\\b`, 'i');
    if (re.test(lower)) return name;
  }
  return null;
}

function classify(sql: string): SqlOperationType {
  const s = sql.trim();
  if (DDL_RE.test(s)) return 'DDL';
  if (DML_WRITE_RE.test(s)) return 'DML';
  if (SELECT_RE.test(s)) return 'SELECT';
  return 'OTHER';
}

function isDestructive(sql: string, op: SqlOperationType): boolean {
  if (op === 'DDL') return true;
  const s = stripStringsAndComments(sql).trim();
  if (/^\s*delete\b/i.test(s) && !/\bwhere\b/i.test(s)) return true;
  if (/^\s*update\b/i.test(s) && !/\bwhere\b/i.test(s)) return true;
  if (/^\s*truncate\b/i.test(s)) return true;
  return false;
}

export function evaluateSqlPolicy(input: string): SqlPolicyResult {
  const normalized = input.trim();
  if (!normalized) {
    return {
      allowed: false,
      operationType: 'OTHER',
      riskLevel: 'low',
      requiresConfirmation: false,
      reason: 'SQL vazio.',
      normalized,
    };
  }

  if (hasMultipleStatements(normalized)) {
    return {
      allowed: false,
      operationType: 'OTHER',
      riskLevel: 'high',
      requiresConfirmation: false,
      reason: 'Múltiplos statements não são permitidos.',
      normalized,
    };
  }

  const blocked = touchesBlockedObject(normalized);
  if (blocked) {
    return {
      allowed: false,
      operationType: classify(normalized),
      riskLevel: 'high',
      requiresConfirmation: false,
      reason: `Acesso ao objeto sensível bloqueado: ${blocked}.`,
      normalized,
    };
  }

  const operationType = classify(normalized);
  if (operationType === 'OTHER') {
    return {
      allowed: false,
      operationType,
      riskLevel: 'medium',
      requiresConfirmation: false,
      reason: 'Tipo de SQL não permitido.',
      normalized,
    };
  }

  const requiresConfirmation = isDestructive(normalized, operationType);
  const riskLevel = requiresConfirmation
    ? 'high'
    : operationType === 'SELECT'
      ? 'low'
      : 'medium';

  return {
    allowed: true,
    operationType,
    riskLevel,
    requiresConfirmation,
    normalized,
  };
}
