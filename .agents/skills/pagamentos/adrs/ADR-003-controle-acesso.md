# ADR-003: Controle de Acesso por Pagamento

## Status

Aceito

## Contexto

A aplicação InTech CRM oferece múltiplos agentes (CEO, CMO, CFO, etc.). O CEO é gratuito, mas os demais agentes requerem pagamento para acesso. O sistema precisa verificar se o usuário tem pagamento confirmado antes de permitir acesso aos agentes premium.

## Decisão

Implementar controle de acesso baseado em status de pagamento com middleware de verificação.

## Justificativa

### Modelo de Acesso

- **CEO**: Sempre disponível (gratuito)
- **Demais agentes**: Requer pagamento confirmado
- **Verificação**: Middleware verifica status do pagamento antes de permitir acesso

### Status de Pagamento

| Status      | Descrição                                | Acesso    |
| ----------- | ---------------------------------------- | --------- |
| `pending`   | Pagamento gerado, aguardando confirmação | Bloqueado |
| `confirmed` | Pagamento confirmado                     | Liberado  |
| `failed`    | Pagamento falhou                         | Bloqueado |
| `expired`   | Pagamento expirou                        | Bloqueado |

### Middleware de Verificação

- **Pró**: Verificação centralizada
- **Pró**: Fácil de adicionar novos agentes premium
- **Contra**: Adiciona latência à requisição

## Implementação

### Verificação de Acesso

```typescript
async function checkPaymentAccess(
  userId: string,
  agentKey: string,
): Promise<boolean> {
  // CEO sempre disponível
  if (agentKey === "ceo") return true;

  // Verificar se usuário tem pagamento confirmado
  const payment = await paymentRepository.findConfirmedByUser(userId);
  return payment !== null;
}
```

### Middleware

```typescript
export function paymentGuard(agentKey: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.user.id;
    const hasAccess = await checkPaymentAccess(userId, agentKey);

    if (!hasAccess) {
      return res.status(403).json({
        error: "Payment required",
        message: "Please complete payment to access this agent",
      });
    }

    next();
  };
}
```

## Consequências

- **Positiva**: Modelo de negócio claro (freemium)
- **Positiva**: Fácil de adicionar novos agentes premium
- **Positiva**: Controle centralizado de acesso
- **Negativa**: Usuários podem ficar frustrados com paywall
- **Negativa**: Necessidade de comunicação clara sobre o modelo

## Alternativas Consideradas

1. **Todos os agentes gratuitos**: Sem monetização
   - **Contra**: Sem receita para sustentar o projeto
2. **Assinatura mensal**: Modelo de assinatura
   - **Contra**: Mais complexo de gerenciar
3. **Pagamento por uso**: Cobrança por mensagem
   - **Contra**: Difícil de implementar, experiência do usuário ruim
