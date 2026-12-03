# ADR-002: Arquitetura de Webhooks

## Status

Aceito

## Contexto

O sistema de pagamentos precisa receber confirmações de pagamento de forma assíncrona. Os provedores (Infinity Pay, PagBank, Santander) enviam notificações via webhook quando um pagamento é confirmado.

## Decisão

Implementar webhooks separados por provedor com validação de assinatura e processamento idempotente.

## Justificativa

### Webhooks Separados por Provedor

- **Pró**: Isolamento de falhas (se um provedor falha, os outros continuam)
- **Pró**: Validação de assinatura específica para cada provedor
- **Pró**: Facilita debug e monitoramento
- **Contra**: Mais endpoints para manter

### Validação de Assinatura

- **Pró**: Segurança contra falsificações
- **Pró**: Cada provedor tem seu próprio método de assinatura
- **Contra**: Necessidade de implementar validação para cada provedor

### Processamento Idempotente

- **Pró**: Evita processamento duplicado
- **Pró**: Webhooks podem ser enviados múltiplas vezes
- **Contra**: Necessidade de verificar se pagamento já foi processado

## Endpoints

| Provedor     | Endpoint                                | Método |
| ------------ | --------------------------------------- | ------ |
| Infinity Pay | `/api/v1/payments/webhook/infinity-pay` | POST   |
| PagBank      | `/api/v1/payments/webhook/pagbank`      | POST   |
| Santander    | `/api/v1/payments/webhook/santander`    | POST   |

## Fluxo de Processamento

1. **Receber webhook** → Validar assinatura
2. **Verificar idempotência** → Checar se pagamento já foi processado
3. **Atualizar status** → Marcar pagamento como confirmado
4. **Desbloquear agente** → Liberar acesso ao usuário
5. **Responder 200** → Confirmar recebimento ao provedor

## Segurança

- Validar assinatura HMAC do webhook
- Usar segredo compartilhado (`PAYMENT_WEBHOOK_SECRET`)
- Registrar IP de origem para auditoria
- Rate limiting para evitar abuso

## Consequências

- **Positiva**: Confirmação de pagamento em tempo real
- **Positiva**: Segurança contra fraudes
- **Negativa**: Necessidade de configurar URLs de webhook em cada provedor
- **Negativa**: Processamento assíncrono pode ter delay

## Alternativas Consideradas

1. **Polling**: Consultar status periodicamente
   - **Contra**: Delay na confirmação, mais requisições
2. **Webhook único**: Um endpoint para todos os provedores
   - **Contra**: Acoplamento, dificuldade de debug
