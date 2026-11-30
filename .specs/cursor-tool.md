---
title: Tool Cursor via CLI/SDK
status: rascunho
created: 2026-11-25
updated: 2026-11-25
owner: usuario
type: feature
---

# Tool Cursor via CLI/SDK

## 1. Contexto e problema

O usuário pediu uma ferramenta para "chamar o Cursor". Não há integração com Cursor no repositório. A forma segura e verificável neste ambiente é invocar o binário `cursor`/`cursor-agent` como subprocess, com argumentos fixos e saída limitada — equivalente a um SDK adapter, sem depender de API HTTP não documentada.

Depende da spec `005` (function calling), que fornece o mecanismo pelo qual o agente solicita essa ferramenta.

## 2. Objetivo

Expor ao agente uma ferramenta `cursor_prompt` que recebe um prompt, executa o Cursor em modo não interativo e devolve a saída textual, com timeout, limites e erro sanitizado.

## 3. Escopo

### 3.1 Inclui

- Porta `CursorToolPort` + adapter `CliCursorTool` no backend.
- Configuração por `CURSOR_BIN` (padrão `cursor-agent`) e `CURSOR_TIMEOUT_MS`.
- Registro da ferramenta no catálogo de tools do chat (spec `005`).
- Validação Zod do prompt (tamanho máximo), allowlist de flags e negação de shell/meta-caracteres.
- Testes unitários com fake runner; atualização de docs e `.env.example`.

### 3.2 Não inclui

- API HTTP/SDK oficial do Cursor (caso exista no ambiente do usuário).
- Sessões interativas, edição automática de arquivos ou acesso a repositórios sem opt-in.
- Execução de comandos arbitrários do SO (spec `007`).
- Busca na internet (spec `008`).

## 4. Personas e fluxos principais

**Persona:** operador interno que deseja delegar tarefas de código ao Cursor a partir do chat do agente.

1. Operador vincula a tool `cursor_prompt` ao agente (catálogo da spec `005`).
2. No chat, pede algo como "use o Cursor para rever este arquivo".
3. O modelo chama `cursor_prompt` com o prompt; o backend executa o binário com timeout.
4. A saída volta ao modelo e aparece no stream como `tool_result`.

## 5. Requisitos funcionais

- **RF-01** — Aceitar apenas `prompt` (string, 1–8000 caracteres).
- **RF-02** — Executar `<CURSOR_BIN> -p <prompt>` sem shell, com `cwd` configurável e ambiente mínimo.
- **RF-03** — Timeout padrão de 60 s, configurável por `CURSOR_TIMEOUT_MS`.
- **RF-04** — Limitar saída a 20 000 caracteres e descartar o resto.
- **RF-05** — Erros viram `CursorToolError` com mensagem genérica; stderr detalhado fica apenas em log interno sem segredos.
- **RF-06** — Testes cobrem sucesso, timeout, saída longa e prompt inválido.

## 6. Regras de negócio

- Nenhum meta-caractere de shell é interpretado (execução via `spawn` com args, não `exec`).
- O prompt é tratado como dado, nunca como comando adicional.
- A tool não altera arquivos do workspace por padrão; operação é somente leitura.

## 7. Critérios de aceite

- [ ] `cursor_prompt` aparece no catálogo de ferramentas quando habilitada.
- [ ] Chamada válida retorna a saída do Cursor dentro dos limites.
- [ ] Timeout e falha geram erro sanitizado sem quebrar o stream.
- [ ] Testes passam e docs/.env.example atualizados.

## 8. Q&A (feature-concept)

- **Por que CLI e não SDK/HTTP?** Não há contrato de API fornecido; CLI é verificável localmente. Se o usuário tiver um SDK/endpoint, a especificação pode ser ajustada sem mudar o port.
- **Por que prompt limitado?** Evita custo/longo tempo de execução e inundação do contexto do modelo.
- **A tool escreve arquivos?** Não nesta spec; edição automática ficaria para uma evolução com opt-in explícito.
