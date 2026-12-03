---
name: pagamentos
description: |
  Integração de pagamentos online na aplicação InTech CRM. Use esta skill sempre que o usuário mencionar pagamentos, PIX, boleto, cartão de crédito, cartão de débito, Infinity Pay, PagBank, Santander, parcelamento, QR code, cobrança, ou quiser adicionar funcionalidades de pagamento à aplicação. Também use quando o usuário mencionar "pagamentos", "cobrança", "checkout", "payment gateway", "gateway de pagamento", "transação", "acesso premium", "desbloquear agentes", ou quiser implementar monetização na aplicação. Esta skill cobre: geração de PIX com QR code, boletos bancários, cartão de crédito/débito, parcelamento em até 4x, integração com Infinity Pay, contas PagBank e Santander, e controle de acesso baseado no status de pagamento.
---

# Pagamentos - InTech CRM

Skill responsável por integrar pagamentos online na aplicação, permitindo que usuários desbloquem acesso a agentes adicionais além do CEO através de pagamentos.

## Visão Geral

O sistema de pagamentos permite que usuários:

- Paguem via PIX (com QR code para escaneamento)
- Paguem via boleto bancário
- Paguem via cartão de crédito ou débito
- Parcele em até 4x no cartão
- Tenham acesso a todos os agentes após pagamento confirmado

## Arquitetura

### Provedores de Pagamento

| Provedor     | Tipo                    | Conta          | Observações                       |
| ------------ | ----------------------- | -------------- | --------------------------------- |
| Infinity Pay | PIX (saída)             | Conta corrente | Principal para recebimento de PIX |
| PagBank      | Crédito, Débito, Boleto | Conta corrente | Parcelamento em até 4x            |
| Santander    | Crédito, Débito, Boleto | Conta corrente | Parcelamento em até 4x            |

### Fluxo de Pagamento

1. **Usuário seleciona agente** → Sistema verifica se está desbloqueado
2. **Se bloqueado** → Exibe tela de pagamento com opções (PIX, Boleto, Cartão)
3. **Usuário escolhe método** → Sistema gera cobrança via provedor
4. **Pagamento confirmado** → Webhook atualiza status → Agente desbloqueado
5. **Acesso liberado** → Usuário pode usar todos os agentes

## Tipos de Pagamento

### PIX

- Geração de QR code via Infinity Pay
- QR code exibido para escaneamento
- Confirmação via webhook
- Acesso imediato após confirmação

### Boleto Bancário

- Geração via PagBank ou Santander
- Vencimento configurável (padrão: 3 dias)
- Confirmação via webhook ou consulta periódica
- Acesso após compensação (1-2 dias úteis)

### Cartão de Crédito/Débito

- Processamento via PagBank ou Santander
- Parcelamento em até 4x (apenas crédito)
- Aprovação em tempo real
- Acesso imediato após aprovação

## Controle de Acesso

### Status de Pagamento

- `pending`: Pagamento gerado, aguardando confirmação
- `confirmed`: Pagamento confirmado, acesso liberado
- `failed`: Pagamento falhou, usuário pode tentar novamente
- `expired`: Pagamento expirou, usuário precisa gerar nova cobrança

### Desbloqueio de Agentes

- **CEO**: Sempre disponível (gratuito)
- **Demais agentes**: Requer pagamento confirmado
- **Verificação**: Middleware verifica status do pagamento antes de permitir acesso

## Implementação

### Estrutura de Arquivos

```
apps/api/src/payments/
├── domain/
│   ├── entities/
│   │   ├── payment.ts
│   │   ├── payment-method.ts
│   │   └── payment-status.ts
│   ├── repositories/
│   │   └── payment-repository.ts
│   └── providers/
│       └── payment-provider.ts
├── application/
│   ├── use-cases/
│   │   ├── create-payment.use-case.ts
│   │   ├── confirm-payment.use-case.ts
│   │   └── check-payment-status.use-case.ts
│   └── ports/
│       └── payment-gateway.ts
├── infrastructure/
│   ├── providers/
│   │   ├── infinity-pay.provider.ts
│   │   ├── pagbank.provider.ts
│   │   └── santander.provider.ts
│   └── repositories/
│       └── payment-repository.impl.ts
└── interface/
    ├── payment.controller.ts
    └── payment.routes.ts
```

### Endpoints

| Método | Rota                                 | Descrição                    |
| ------ | ------------------------------------ | ---------------------------- |
| POST   | `/api/v1/payments`                   | Cria nova cobrança           |
| GET    | `/api/v1/payments/:id`               | Consulta status do pagamento |
| POST   | `/api/v1/payments/webhook/:provider` | Webhook para confirmação     |
| GET    | `/api/v1/payments/status`            | Verifica status do usuário   |

### Variáveis de Ambiente

```env
# Infinity Pay
INFINITY_PAY_API_KEY=your_api_key
INFINITY_PAY_API_SECRET=your_api_secret
INFINITY_PAY_BASE_URL=https://api.infinitypay.com.br

# PagBank
PAGBANK_API_KEY=your_api_key
PAGBANK_API_SECRET=your_api_secret
PAGBANK_BASE_URL=https://api.pagbank.com.br

# Santander
SANTANDER_API_KEY=your_api_key
SANTANDER_API_SECRET=your_api_secret
SANTANDER_BASE_URL=https://api.santander.com.br

# Webhook
PAYMENT_WEBHOOK_SECRET=your_webhook_secret
```

## Boas Práticas

1. **Idempotência**: Sempre verificar se pagamento já existe antes de criar novo
2. **Webhook**: Validar assinatura do webhook antes de processar
3. **Timeout**: Configurar timeout adequado para chamadas externas (30s)
4. **Retry**: Implementar retry com backoff para falhas temporárias
5. **Log**: Registrar todas as transações para auditoria
6. **Segurança**: Nunca expor chaves de API no frontend

## Referências

- [ADR-001: Escolha do Provedor de Pagamento](./adrs/ADR-001-provedor-pagamento.md)
- [ADR-002: Arquitetura de Webhooks](./adrs/ADR-002-webhooks.md)
- [ADR-003: Controle de Acesso por Pagamento](./adrs/ADR-003-controle-acesso.md)
