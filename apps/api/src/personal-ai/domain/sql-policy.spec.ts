import { describe, expect, it } from 'vitest';
import { evaluateSqlPolicy } from './sql-policy.js';

describe('evaluateSqlPolicy', () => {
  it('allows select', () => {
    const r = evaluateSqlPolicy('select * from agents limit 10');
    expect(r.allowed).toBe(true);
    expect(r.operationType).toBe('SELECT');
    expect(r.requiresConfirmation).toBe(false);
  });

  it('blocks multiple statements', () => {
    const r = evaluateSqlPolicy('select 1; drop table agents;');
    expect(r.allowed).toBe(false);
  });

  it('requires confirmation for ddl', () => {
    const r = evaluateSqlPolicy('create table x(id int)');
    expect(r.allowed).toBe(true);
    expect(r.operationType).toBe('DDL');
    expect(r.requiresConfirmation).toBe(true);
  });

  it('requires confirmation for delete without where', () => {
    const r = evaluateSqlPolicy('delete from agents');
    expect(r.allowed).toBe(true);
    expect(r.requiresConfirmation).toBe(true);
  });

  it('blocks sensitive tables', () => {
    const r = evaluateSqlPolicy('select * from users');
    expect(r.allowed).toBe(false);
    expect(r.reason).toContain('users');
  });
});
