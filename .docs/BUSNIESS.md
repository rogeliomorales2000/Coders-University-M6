# BUSNIESS.md

Domínio de negócio do projeto. Descreve o **produto alvo** — a maior parte ainda não está implementada (ver `ARCHITECTURE.md`, seção "Alvo").

## 1. Visão geral

Plataforma para **gerenciar agentes customizados/personalizados/privados**. Em uma frase: o usuário consegue **criar, executar, atualizar e verificar** os próprios agentes a partir de uma interface web, com o backend cuidando do ciclo de vida e da execução.

## 2. Conceitos

| Conceito        | Descrição                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------- |
| **Agente**      | Configuração nomeada que descreve um comportamento de IA (instruções, modelo, ferramentas, parâmetros). |
| **Agente customizado / personalizado / privado** | Agente de propriedade do usuário, ajustado ao seu caso e não compartilhado publicamente. |
| **Execução**    | Rodar um agente com uma entrada e obter uma saída.                                            |
| **Verificação** | Inspecionar o estado, a configuração e/ou o histórico de execuções de um agente.              |

## 3. Capacidades (macro)

- **Criar** — definir um novo agente.
- **Executar** — rodar um agente.
- **Atualizar** — editar a configuração de um agente.
- **Verificar** — consultar/listar/auditar agentes e suas execuções.

Cada capacidade será decomposta em specs (via `breakdown-specs`) antes de implementar — ver `RULES.md`.

## 4. Atores

- **Usuário/operador** — dono dos seus agentes; cria, executa, atualiza e verifica.
- *(A definir)* administração, times/organizações, compartilhamento.

## 5. Regras de negócio (a definir)

> Ainda não há regras fechadas. Perguntas em aberto a resolver via `feature-concept` antes de codar:
>
> - O que compõe um agente (campos obrigatórios/opcionais)? Há versionamento?
> - Quem pode ver/executar um agente? Há escopo por usuário/organização?
> - Quais limites de execução (tempo, custo, concorrência, rate limit)?
> - O que "verificar" significa exatamente (status, logs, métricas, diff de versões)?
> - Histórico de execuções é persistido? Por quanto tempo?

## 6. Integrações (a definir)

- Provedores de modelos de IA (OpenAI, Gemini, Ollama, ...) — decisão pendente.
- Persistência (banco + ORM) — decisão pendente.
- Autenticação/autorização — decisão pendente.

## 7. Fora de escopo (até segunda ordem)

- Compartilhamento público/marketplace de agentes.
- Faturamento/monetização.

> Este documento é um **ponto de partida**. Ao implementar cada capacidade, mova as decisões tomadas para cá (e registre o ADR correspondente).
