# ADR-001: Escolha do Provedor de Pagamento

## Status

Aceito

## Contexto

A aplicação InTech CRM precisa de um sistema de pagamentos para desbloquear acesso a agentes adicionais além do CEO. Os requisitos são:

- PIX com QR code para pagamento instantâneo
- Boletos bancários
- Cartão de crédito e débito
- Parcelamento em até 4x
- Contas correntes no PagBank e Santander

## Decisão

Utilizar múltiplos provedores de pagamento:

| Provedor         | Uso Principal                 | Conta          |
| ---------------- | ----------------------------- | -------------- |
| **Infinity Pay** | PIX (saída de conta corrente) | Conta corrente |
| **PagBank**      | Crédito, Débito, Boleto       | Conta corrente |
| **Santander**    | Crédito, Débito, Boleto       | Conta corrente |

## Justificativa

### Infinity Pay

- **Pró**: Especializado em PIX, API simples, confirmação em tempo real
- **Pró**: Ideal para saída de conta corrente via PIX
- **Contra**: Não suporta cartão ou boleto

### PagBank

- **Pró**: Suporta todos os métodos (PIX, cartão, boleto)
- **Pró**: Parcelamento em até 4x
- **Pró**: Infraestrutura robusta do Banco Pan
- **Contra**: Taxas ligeiramente maiores para PIX

### Santander

- **Pró**: Suporta todos os métodos (PIX, cartão, boleto)
- **Pró**: Parcelamento em até 4x
- **Pró**: Confiabilidade de um grande banco
- **Contra**: Integração mais complexa

## Consequências

- **Positiva**: Redundância de provedores (se um falha, outro assume)
- **Positiva**: Flexibilidade para oferecer múltiplos métodos de pagamento
- **Negativa**: Complexidade de manter 3 integrações
- **Negativa**: Necessidade de mapear qual provedor usar para cada método

## Alternativas Consideradas

1. **Apenas PagBank**: Mais simples, mas sem redundância
2. **Apenas Santander**: Mais simples, mas sem redundância
3. **Stripe**: Não suporta PIX nativamente no Brasil
4. **Mercado Pago**: Boa opção, mas sem conta corrente específica
