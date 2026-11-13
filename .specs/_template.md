---
title: <Título curto da feature>
status: rascunho # rascunho | em-refino | aprovada | implementando | concluída
created: <YYYY-MM-DD>
updated: <YYYY-MM-DD>
owner: <quem solicitou / responsável>
type: <feature | crud | refactor | bug | infra | spike>
---

# <Título curto da feature>

## 1. Contexto e problema

> Qual problema real esta feature resolve, para quem, e o que existe hoje no repositório.
> Cite os arquivos/workspaces afetados e o que é "Alvo" (não implementado) — ver `.docs/ARCHITECTURE.md`.

## 2. Objetivo

> Resultado esperado em uma ou duas frases. Evite adjetivos vagos ("rápido", "bonito").
> Se houver métrica de sucesso, declare-a.

## 3. Escopo

### 3.1 Inclui

> Lista objetiva do que será entregue nesta spec.

### 3.2 Não inclui

> Lista explícita do que fica para outra spec. É a seção que mais evita retrabalho.

## 4. Personas e fluxos principais

> Quem usa, com qual permissão, e o passo a passo do fluxo principal (incluindo estados de erro).

## 5. Requisitos funcionais

> Numere (RF-01, RF-02...). Cada requisito deve ser verificável.

## 6. Regras de negócio

> Numere (RN-01, RN-02...). Validações, limites, unicidade, ciclo de vida, autorização.

## 7. Modelo de dados

> Tabelas/coleções, campos, tipos, nulabilidade, defaults, relações, índices e constraints.
> Inclua o que acontece com os dados em update/delete e migrações.

## 8. Contratos/API

> Endpoints, métodos, payloads, respostas, códigos de status e formato de erro.
> Para features sem API, descreva as interfaces/eventos equivalentes.

## 9. Arquitetura e organização

> Camadas, pastas e dependências permitidas. Quais padrões do monorepo se aplicam
> (`interface` / `application` / `domain` / `infrastructure`, ESM, imports `.js`, etc.).

## 10. Requisitos não funcionais

> Performance, volume, segurança, observabilidade, acessibilidade, i18n, compatibilidade.

## 11. Critérios de aceite

> Numere (CA-01, CA-02...). Cada critério precisa ser provável por teste, comando ou inspeção.
> Cubra caminho feliz, validações, erros, bordas e persistência.

## 12. Testes e QA

> Testes unitários/e2e previstos e os portões de `.docs/QA.md` que serão rodados.
> Não prometa testes que não serão implementados.

## 13. Riscos e dependências

> Bloqueios, decisões pendentes, dependências externas, itens "Alvo" e mitigações.

## 14. Decisões e Q&As

> Perguntas da entrevista (`feature-concept`) e respostas. Registre defaults aceitos e o motivo.

## 15. Referências

> Links para docs, ADRs, specs relacionadas e arquivos de código relevantes.
