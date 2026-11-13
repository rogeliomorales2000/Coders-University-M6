---
title: Console web de agentes (Agents Studio)
status: concluída
created: 2026-11-12
updated: 2026-11-12
owner: a definir
type: feature
---

# Console web de agentes (Agents Studio)

## 1. Contexto e problema

O objetivo do produto é gerenciar agentes customizados/privados (`.docs/BUSNIESS.md`), mas hoje o repositório não tem nenhuma interface: o `apps/web` é **Alvo** e não existe (`.docs/ARCHITECTURE.md`). O único backend é o "Hello World" do NestJS; o CRUD de agentes está especificado em [`agents-crud.md`](./agents-crud.md), porém **ainda não implementado**.

Sem uma UI, o operador depende de `curl`/inspeção manual para criar agentes, comparar configurações e alternar versões — atividades centrais do domínio, já que a configuração é versionada e imutável. Esta spec entrega o **console web de gestão de agentes** (marca **Agents Studio**), consumindo o contrato REST da spec 001 e funcionando com dados simulados (MSW) enquanto a API real não existe.

## 2. Objetivo

Disponibilizar em `apps/web` (React + Vite) uma interface dark, responsiva (desktop e mobile) e acessível para listar, criar, detalhar, editar, duplicar, pausar, versionar configurações, reativar versões e remover agentes, com troca explícita entre backend simulado e real por variável de ambiente.

**Sucesso:** um operador consegue executar o ciclo completo de gestão de um agente em menos de 2 minutos, sem editar JSON à mão (exceto `settings`, que é JSONB por contrato), e todos os critérios de aceite são verificáveis com os testes e portões definidos nesta spec.

## 3. Escopo

### 3.1 Inclui

- Novo workspace **`apps/web`** com React + Vite + TypeScript strict.
- **Tema dark único** com Tailwind CSS v4 + shadcn/ui, sistema de tokens semânticos e direção visual "bancada de instrumentos" (seção 9.2).
- Shell responsivo: rail lateral no desktop, top bar + `Sheet` no mobile, skip link e landmarks.
- **Lista de agentes** com busca textual (`q`), filtros por `status` e `triggerType`, paginação e tamanho de página; estado na URL.
- **Detalhe do agente** com abas (Visão geral, Instruções, Configuração, Histórico) refletidas na URL.
- **Criação** de agente com configuração inicial opcional (uma chamada `POST /agents`).
- **Edição** dos dados cadastrais (`PATCH /agents/:id`), separada da configuração.
- **Nova versão de configuração** (`POST /agents/:id/configs`) e **reativação** de versão (`POST /agents/:id/configs/:configId/activate`).
- **Duplicar agente** no cliente (`GET /agents/:id` + `POST /agents`), com novo nome obrigatório.
- **Alternar status** `ACTIVE`/`INACTIVE` via `PATCH`.
- **Excluir agente** com `AlertDialog` de confirmação (`DELETE`, cascata).
- Camada de dados tipada: cliente `fetch`, TanStack Query, chaves e invalidações, mapeamento de erros do NestJS.
- **MSW** no browser e no Node, com seed realista, paginação, filtros, validações, `404` e `409`, latência simulada e armazenamento em memória.
- Modo de execução `VITE_API_MODE=mock|real` (default `mock` em dev, `real` em produção) e `VITE_API_URL` (default `/api` com proxy de dev para `localhost:8080`).
- Preset **`@repo/typescript-config/vite.json`** e referência no `apps/web`.
- Scripts do workspace: `dev`, `build`, `preview`, `lint`, `check-types`, `test`, `test:watch`, `test:e2e`.
- Ajuste mínimo do `turbo.json` para os artefatos reais (`dist/**`) e para o novo workspace.
- Testes unitários/componente (Vitest + Testing Library) e um fluxo smoke e2e (Playwright) em modo mock.
- Atualização de `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md` e `.specs/INDEX.md` ao concluir.

### 3.2 Não inclui

- Implementação da API de agentes (spec 001) — o modo real depende dela.
- Autenticação, autorização, login, perfis, times ou multi-tenancy.
- Execução/teste de agentes, histórico de execuções, agendador cron real ou streaming.
- Integração com Mastra.ai ou qualquer provedor de LLM.
- Edição da configuração **ativa** in-place; toda alteração gera nova versão (regra da spec 001).
- Endpoint composto de agente + configuração; a UI compõe chamadas existentes.
- Command palette (⌘K), diff visual entre versões, editor JSON sofisticado (CodeMirror/Monaco) ou cópia do ID como funcionalidade destacada.
- Tema claro, seletor de tema ou i18n multi-idioma (UI em pt-BR).
- Página de configurações globais, gestão de usuários, onboarding ou telemetria.
- Deploy, CI, Docker do frontend ou configuração de CDN.
- Virtualização de listas: a UI limita `pageSize` a 50.
- Ordenação por coluna: o contrato só expõe `createdAt desc`.

## 4. Personas e fluxos principais

**Persona:** operador/desenvolvedor interno, dono dos seus agentes, sem autenticação nesta fase. Usa desktop para trabalho denso e mobile para consultas rápidas e pausas de emergência.

### 4.1 Fluxo — encontrar e inspecionar

1. Operador abre `/agents`; vê a lista paginada, ordenada por `createdAt desc`.
2. Busca por nome/descrição, filtra por status e gatilho; filtros refletem na URL e sobrevivem a reload/voltar.
3. Seleciona um agente; vê a aba **Visão geral** com gatilho, modelo, versão ativa e timestamps.
4. Navega para **Instruções** (texto completo, copiável) ou **Histórico** (versões, com a ativa marcada).

### 4.2 Fluxo — criar

1. Operador clica **Novo agente** (`/agents/new`).
2. Preenche nome, descrição, instruções e, opcionalmente, configuração inicial (gatilho, timezone, modelo, parâmetros, settings).
3. Corrige erros inline; o botão **Criar agente** fica habilitado até o envio e mostra spinner durante a requisição.
4. Em sucesso, é levado ao detalhe do agente com toast "Agente criado".
5. Se o nome já existir (`409`), o erro aparece no campo nome com o valor preservado.

### 4.3 Fluxo — versionar configuração

1. No detalhe, operador clica **Nova versão** (`/agents/:id/configs/new`).
2. O formulário parte dos valores da configuração ativa e explica que a versão atual será preservada no histórico.
3. Ao salvar, a nova versão vira ativa, o histórico é invalidado e o detalhe mostra a nova versão.
4. No histórico, operador pode reativar uma versão antiga; a ação pede confirmação e indica qual versão será ativada.

### 4.4 Fluxo — editar, duplicar, pausar e excluir

1. **Editar** (`/agents/:id/edit`) altera apenas dados cadastrais; configuração tem link para nova versão.
2. **Duplicar** abre diálogo com nome novo (default `"<nome> (cópia)"`), copia descrição, instruções e configuração ativa em um único `POST /agents`.
3. **Pausar/Ativar** no menu de ações altera `status` via `PATCH`, com toast e atualização da lista/detalhe.
4. **Excluir** exige confirmação explícita; em sucesso volta à lista com toast. Falha mantém o diálogo e mostra erro.

### 4.5 Estados de UI

- **Carregando:** `Skeleton` com a forma do conteúdo (tabela, cartões, detalhe, formulário).
- **Vazio real:** nenhum agente cadastrado → convite para criar o primeiro, com texto explicativo.
- **Vazio de busca:** filtros sem resultado → mensagem e ação "Limpar filtros".
- **Erro de leitura:** mensagem com causa legível e botão **Tentar novamente**; preserva filtros.
- **Erro de escrita:** toast com mensagem da API e inline quando o erro for de campo.
- **Não encontrado:** `404` de agente → página de não encontrado com link para a lista.
- **Sem permissão:** não se aplica (sem autenticação).

## 5. Requisitos funcionais

- **RF-01** — Exibir shell com marca "Agents Studio", navegação "Agentes" e indicador discreto de modo `mock` ("Dados simulados") quando aplicável.
- **RF-02** — Listar agentes com `page`, `pageSize` (20/50), `q`, `status` e `triggerType`; refletir todos os filtros em query params e restaurá-los ao recarregar.
- **RF-03** — Exibir contagem total, intervalo visível ("1–20 de 42"), paginação anterior/próxima e tamanho de página.
- **RF-04** — Busca textual com debounce de 300 ms, sem disparar requisição por tecla; limpar busca remove `q` e volta à página 1.
- **RF-05** — Exibir tabela densa no desktop e cartões no mobile, com nome, status, gatilho (expressão cron quando houver), modelo, atualização e ações.
- **RF-06** — Abrir o detalhe ao acionar o link do nome (não por `div` clicável); o menu de ações não dispara navegação.
- **RF-07** — Detalhe com abas `visao-geral`, `instrucoes`, `configuracao`, `historico`; aba ativa em `?tab=`, default `visao-geral`.
- **RF-08** — Visão geral exibe descrição, ID, status, criado/atualizado (`Intl`), gatilho, cron (se houver), timezone, modelo, temperatura, `maxTokens` e versão ativa.
- **RF-09** — Instruções exibem o texto completo como texto puro (sem HTML), com botão **Copiar instruções** e feedback "Copiado"; link para editar.
- **RF-10** — Configuração exibe a configuração ativa como ficha técnica; `settings` formatado em `<pre>` com tabulação de 2 espaços; botão **Nova versão**.
- **RF-11** — Histórico lista versões em `version desc`, com paginação, badge da versão ativa, data e ações **Ver detalhes** (Sheet) e **Ativar** (oculto na ativa).
- **RF-12** — Ativar versão pede confirmação (`AlertDialog`) e, em sucesso, atualiza detalhe e histórico; reativar a ativa não é oferecido.
- **RF-13** — Criar agente com campos `name`, `description`, `instructions`, `status` (bloco avançado) e configuração inicial opcional; uma única chamada com `config` quando preenchida.
- **RF-14** — Validar no cliente antes de enviar, com mensagens por campo; erros do servidor (`400`, `409`) mapeados para os campos correspondentes.
- **RF-15** — Editar `name`, `description`, `instructions` e `status`; salvar apenas campos alterados; bloquear navegação com alterações não salvas.
- **RF-16** — Criar nova versão de configuração com `triggerType`, `cronExpression` (condicional), `timezone`, `model`, `temperature`, `maxTokens` e `settings`, pré-preenchida a partir da ativa.
- **RF-17** — Editor de `settings` aceita objeto JSON válido, rejeita array/escalar/JSON inválido e conteúdo acima de 16 KB, com contador de bytes e mensagem clara.
- **RF-18** — Duplicar agente via diálogo com novo nome obrigatório, único na lista conhecida; copiar dados e configuração ativa; toast e navegação para a cópia.
- **RF-19** — Alternar status no menu do agente e no detalhe, com confirmação apenas ao pausar (não ao ativar); atualizar caches afetados.
- **RF-20** — Excluir agente com `AlertDialog` que cita o nome; em sucesso, invalidar lista e navegar para `/agents`.
- **RF-21** — Exibir toasts de sucesso/erro acessíveis (`aria-live`), sem duplicar a mensagem inline.
- **RF-22** — Modo `mock`: servir todo o contrato via MSW com seed, latência e erros simulados; modo `real`: chamar a API por `VITE_API_URL`, sem registrar o worker.
- **RF-23** — Exibir página 404 própria para rotas desconhecidas e para agente inexistente, com link de retorno.
- **RF-24** — Preservar a aba e os filtros ao navegar de volta do detalhe para a lista quando possível (botão "Voltar" usa histórico; fallback `/agents`).

## 6. Regras de negócio

- **RN-01** — Toda validação de campos espelha a spec 001: `name` 1–120 (trim, único), `description` ≤ 2.000 (`""` → `null`), `instructions` 1–20.000, `status` `ACTIVE|INACTIVE`.
- **RN-02** — Configuração: `triggerType` `MANUAL|CRON` (default `MANUAL`); `CRON` exige `cronExpression` válida (5 ou 6 campos); `MANUAL` proíbe cron; `timezone` IANA (default `UTC`).
- **RN-03** — `model` ≤ 120; `temperature` entre 0 e 2 (passo 0,1); `maxTokens` inteiro entre 1 e 1.000.000; `settings` objeto JSON ≤ 16 KB.
- **RN-04** — A configuração ativa é imutável na UI: nunca há edição in-place; alterações sempre geram nova versão.
- **RN-05** — A UI nunca assume que existe configuração ativa; se ausente, exibe estado "Sem configuração ativa" e oferece criar a primeira versão.
- **RN-06** — Nenhuma regra de negócio é reimplementada na UI além de validação de formulário; o servidor é a fonte da verdade e seus erros têm precedência.
- **RN-07** — Duplicar gera nome novo: se o nome informado já existir, mostra `409` no campo e não navega.
- **RN-08** — A exclusão é física e irreversível; sempre confirmada com o nome do agente.
- **RN-09** — Pausar (`INACTIVE`) não altera configuração nem histórico; a UI deve deixar isso explícito no texto de confirmação.
- **RN-10** — Nada é enviado em duplicidade: botões de submit ficam desabilitados durante mutações; requisições de busca são canceláveis.
- **RN-11** — `triggerType=MANUAL` envia `cronExpression: null`; campos opcionais vazios são enviados como `null` (nunca string vazia).
- **RN-12** — O modo `mock` nunca é ativado silenciosamente em produção: default `real`; se `mock` for forçado, o badge "Dados simulados" fica visível.
- **RN-13** — Nenhum conteúdo do agente é renderizado como HTML; instruções e `settings` são texto.

## 7. Modelo de dados

Não há persistência nova. O frontend define tipos espelhando o contrato da spec 001 em `src/features/agents/api/types.ts` (arquivo único, candidato a extração futura para um pacote compartilhado quando a API existir).

```ts
type AgentStatus = "ACTIVE" | "INACTIVE";
type TriggerType = "MANUAL" | "CRON";

interface AgentConfig {
  id: string;
  agentId?: string;
  version: number;
  isActive: boolean;
  triggerType: TriggerType;
  cronExpression: string | null;
  timezone: string;
  model: string | null;
  temperature: number | null;
  maxTokens: number | null;
  settings: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

interface AgentSummary {
  id: string;
  name: string;
  description: string | null;
  status: AgentStatus;
  activeConfig: AgentConfig | null;
  createdAt: string;
  updatedAt: string;
}

interface AgentDetail extends AgentSummary {
  instructions: string;
}

interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
}
```

### 7.1 Estado de URL

| Tela    | Parâmetros                                       | Default                 |
| ------- | ------------------------------------------------ | ----------------------- |
| Lista   | `q`, `status`, `triggerType`, `page`, `pageSize` | `page=1`, `pageSize=20` |
| Detalhe | `tab`                                            | `visao-geral`           |

- Parâmetros vazios/inválidos são ignorados (fallback ao default), sem erro de tela.
- `pageSize` aceito: `20` ou `50`; outro valor → `20`.

### 7.2 Store do mock (MSW)

- Em memória, por sessão do navegador; reset a cada reload (seed determinístico).
- Seed com 10 agentes cobrindo: ativo/inativo, `MANUAL`/`CRON`, com/sem modelo, instruções curtas e longas (até ~4 KB), `settings` com objeto, `null` e vazio.
- Ao menos 2 agentes com 3 versões de configuração para exercitar o histórico.
- Handlers implementam paginação, busca case-insensitive em nome/descrição, filtros, `404`, `409` e `400` com o formato do NestJS.
- Latência simulada de 200–400 ms; em testes, configurável para 0.
- Seed e handlers compartilhados entre browser e Node (`mocks/seed.ts`, `mocks/handlers.ts`).

## 8. Contratos/API

Base consumida: `VITE_API_URL` (default `/api`). Em dev, o Vite faz proxy de `/api` para `http://localhost:8080`, reescrevendo para a rota sem prefixo (`/api/agents` → `/agents`). O contrato completo está em [`agents-crud.md`](./agents-crud.md); a UI usa apenas:

| Método | Rota                                         | Uso na UI                     |
| ------ | -------------------------------------------- | ----------------------------- |
| GET    | `/agents?page&pageSize&q&status&triggerType` | lista                         |
| POST   | `/agents`                                    | criar (com `config` opcional) |
| GET    | `/agents/:id`                                | detalhe/edição/duplicação     |
| PATCH  | `/agents/:id`                                | editar dados, alternar status |
| DELETE | `/agents/:id`                                | excluir                       |
| POST   | `/agents/:id/configs`                        | nova versão                   |
| GET    | `/agents/:id/configs?page&pageSize`          | histórico                     |
| POST   | `/agents/:id/configs/:configId/activate`     | reativar versão               |

- **Erros:** o cliente normaliza `{ statusCode, message, error }`; `message` string ou array.
- **Mapeamento:** `409` com "nome"/"name" → erro do campo `name`; `400` com mensagem contendo o nome do campo → inline; demais → toast.
- **Inexistente:** `404` em leitura de detalhe → página 404; em mutação → toast + retorno à lista.
- **Cancelamento:** `AbortSignal` propagado do TanStack Query para `fetch`.
- **Idempotência:** submit duplicado bloqueado no cliente; mutações não são otimistas (exceto nenhuma, nesta versão).
- **Modo real:** requer a API 001 implementada e acessível; sem CORS em dev graças ao proxy; em produção, same-origin/reverse proxy ou CORS habilitado.
- **Contrato do mock:** mesmos paths e formatos, incluindo o envelope `{ data, meta }` e o formato de erro do NestJS.

## 9. Arquitetura e organização

### 9.1 Estrutura de pastas

```
apps/web/
├── index.html
├── package.json
├── vite.config.ts
├── vitest.config.ts
├── playwright.config.ts
├── components.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── .env.example
├── e2e/
│   └── agents-smoke.spec.ts
└── src/
    ├── main.tsx
    ├── app/
    │   ├── app.tsx
    │   ├── providers.tsx
    │   └── router.tsx
    ├── routes/
    │   ├── agents-list-page.tsx
    │   ├── agent-create-page.tsx
    │   ├── agent-detail-page.tsx
    │   ├── agent-edit-page.tsx
    │   ├── agent-config-create-page.tsx
    │   └── not-found-page.tsx
    ├── features/agents/
    │   ├── api/
    │   │   ├── agents.api.ts
    │   │   ├── agents.queries.ts
    │   │   └── types.ts
    │   ├── components/
    │   │   ├── agent-table.tsx
    │   │   ├── agent-card.tsx
    │   │   ├── agent-filters.tsx
    │   │   ├── agent-status-badge.tsx
    │   │   ├── agent-form.tsx
    │   │   ├── agent-config-form.tsx
    │   │   ├── agent-config-history.tsx
    │   │   ├── agent-actions-menu.tsx
    │   │   ├── duplicate-agent-dialog.tsx
    │   │   ├── delete-agent-dialog.tsx
    │   │   └── agent-spec-sheet.tsx
    │   ├── lib/
    │   │   ├── agent-form-schema.ts
    │   │   ├── agent-config-form-schema.ts
    │   │   ├── error-mapping.ts
    │   │   └── timezone.ts
    │   └── pages/ (composição de telas, se necessário)
    ├── components/
    │   ├── app-shell/
    │   │   ├── app-shell.tsx
    │   │   ├── sidebar.tsx
    │   │   ├── mobile-nav.tsx
    │   │   ├── page-header.tsx
    │   │   └── brass-rule.tsx
    │   └── ui/ (gerados pelo shadcn)
    ├── lib/
    │   ├── api-client.ts
    │   ├── env.ts
    │   ├── format.ts
    │   ├── utils.ts
    │   └── copy.ts
    ├── mocks/
    │   ├── browser.ts
    │   ├── handlers.ts
    │   ├── seed.ts
    │   └── server.ts
    └── styles/globals.css
```

Regras:

- `routes/` compõe telas e lê URL/query; `features/agents/` concentra domínio de UI, chamadas e formulários; `components/app-shell/` é layout; `components/ui/` é shadcn gerado.
- Nenhum componente de feature importa outro por caminho profundo fora do barrel local; não criar barrel global.
- Tipos do contrato só em `features/agents/api/types.ts`.
- Mutações e queries só via hooks de `agents.queries.ts`; componentes não chamam `fetch`.
- `lib/env.ts` é o único lugar que lê `import.meta.env`.
- Imports absolutos com alias `@/` configurado no Vite, tsconfig e `components.json`.

### 9.2 Sistema visual (obrigatório)

**Direção:** "bancada de instrumentos" — ferramenta de trabalho densa, precisa e sóbria, com um único gesto expressivo: a **régua de latão** sob o título da página, que sustenta as abas. Sem estética de dashboard SaaS, sem preto + verde ácido, sem creme + terracota.

**Tokens (CSS variables em `globals.css`, tema dark único):**

| Token                  | Valor     | Uso                                 |
| ---------------------- | --------- | ----------------------------------- |
| `--background`         | `#0A0E12` | fundo do app                        |
| `--foreground`         | `#E9E4D9` | texto principal (osso)              |
| `--card`               | `#11171D` | superfície de painéis               |
| `--card-foreground`    | `#E9E4D9` | texto em painéis                    |
| `--popover`            | `#161E26` | overlays                            |
| `--border`             | `#24303A` | hairlines                           |
| `--input`              | `#24303A` | borda de controles                  |
| `--muted`              | `#161E26` | fundo sutil                         |
| `--muted-foreground`   | `#93A1AC` | texto secundário                    |
| `--primary`            | `#C8A24A` | latão: ação primária/foco/aba ativa |
| `--primary-foreground` | `#0A0E12` | texto sobre latão                   |
| `--secondary`          | `#1B2530` | botão secundário                    |
| `--accent`             | `#202B36` | hover de item                       |
| `--destructive`        | `#D97066` | exclusão/erro                       |
| `--success`            | `#6FAF8B` | status ativo                        |
| `--warning`            | `#D9A05B` | aviso                               |
| `--info`               | `#7FA6C9` | informativo                         |
| `--ring`               | `#C8A24A` | anel de foco                        |
| `--radius`             | `6px`     | controles; overlays `10px`          |

- `color-scheme: dark` no `<html>`, `theme-color` `#0A0E12`, sem `dark:` manual e sem tema claro.
- **Tipografia:** `Instrument Serif` para títulos de página e headlines de empty state; `Instrument Sans` para UI e corpo; `JetBrains Mono` apenas para IDs, versões, expressões cron e timestamps. Fontes via `@fontsource` (sem CDN). Escala: 11/12/13/15/18/24/36; pesos 400/500/600; body 13–15 px, `line-height` 1.45.
- **Densidade:** linhas de tabela 48 px; ritmo vertical 24 px; raio 6 px; sem sombras fora de overlays; sem cards dentro de cards.
- **Latão é bisturi:** só ação primária, indicador de aba ativa, foco e a régua. Nunca em grandes áreas.
- **Copy:** pt-BR, sentence case, voz ativa, sem all-caps, sem "·" como separador decorativo, sem emoji. Botões nomeiam o resultado ("Criar agente", "Salvar alterações", "Ativar versão 2").
- **Motion:** apenas resposta a ação (fade 120 ms em troca de aba/painel, overlays do shadcn, skeleton). Respeitar `prefers-reduced-motion`.
- **Números e datas:** `tabular-nums` em colunas numéricas; `Intl.DateTimeFormat('pt-BR')` e `Intl.RelativeTimeFormat('pt-BR')`, com `title`/`time dateTime` para o valor absoluto.

### 9.3 Layout

**Desktop (≥ 1024 px):** rail fixo de 248 px com marca, navegação "Agentes" e rodapé com badge de modo; conteúdo com largura máxima de 1200 px; page header com título em serifa, descrição, ações e régua de latão; tabela densa; detalhe com ficha técnica em grade de 2–4 colunas.

```
┌──────────────┬──────────────────────────────────────────────┐
│ AS Agents    │ Agentes                            [Novo]   │
│ Studio       │ 12 agentes no total                          │
│              │ ─────────────────────────────────────────── │
│ ▸ Agentes    │ [Buscar…] [Status] [Gatilho] [Limpar]        │
│              │ ┌──────────────────────────────────────────┐ │
│              │ │ Agente      Status  Gatilho  Atualizado  │ │
│              │ │ Triagem…    ● Ativo Cron     12 nov      │ │
│              │ └──────────────────────────────────────────┘ │
│ Dados simul. │ 1–10 de 10          [20▾]  ‹ 1 ›            │
└──────────────┴──────────────────────────────────────────────┘
```

**Mobile (< 768 px):** top bar com marca + botão de menu (`Sheet`); busca em largura total; filtros em `Sheet`; lista em cartões; CTA fixo no rodapé; detalhe empilhado; formulários em coluna única com barra de ações fixa e `env(safe-area-inset-bottom)`.

**Breakpoints:** `< 768` mobile; `768–1023` compacto (tabela simplificada ou cartões); `≥ 1024` rail fixo.

### 9.4 Inventário de componentes

- **shadcn/ui:** Button, Input, Textarea, Label, Field/FieldGroup, Select, Combobox (se disponível), ToggleGroup, Checkbox/Switch, Table, Tabs, Badge, Dialog, AlertDialog, Sheet, DropdownMenu, Tooltip, Skeleton, Separator, Pagination, Sonner, Empty (ou composição equivalente), Spinner.
- **App shell:** `AppShell`, `Sidebar`, `MobileNav`, `PageHeader`, `BrassRule`, `ModeBadge`.
- **Feature:** `AgentTable`, `AgentCard`, `AgentFilters`, `AgentStatusBadge`, `AgentForm`, `AgentConfigForm`, `AgentConfigHistory`, `AgentActionsMenu`, `DuplicateAgentDialog`, `DeleteAgentDialog`, `AgentSpecSheet`.
- Todos os overlays têm título (visual ou `sr-only`); ícones em botões têm `aria-label`; ícones decorativos `aria-hidden`.

### 9.5 Dependências previstas

`react`, `react-dom`, `react-router`, `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`, `zod`, `tailwindcss` + `@tailwindcss/vite`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `sonner`, `msw`, `croner` (validação de cron no cliente), `@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono`. Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`, `@playwright/test`, `oxlint`, `prettier`, `@repo/typescript-config`.

Versões estáveis compatíveis com Node ≥ 24; fixar no `package.json` e seguir a documentação da versão instalada (Tailwind v4, shadcn e MSW v3 podem diferir do conhecimento prévio).

## 10. Requisitos não funcionais

- **Responsividade:** funcional de 360 px a 1440+ px, sem scroll horizontal; alvos de toque ≥ 44 px no mobile.
- **Acessibilidade (AA):** contraste ≥ 4,5:1 no texto; foco visível em tudo que é interativo; navegação completa por teclado; skip link; headings hierárquicos; tabela semântica com `caption`/`th`; diálogos com título e retorno de foco; toasts em `aria-live="polite"`; status nunca só por cor (texto + ícone); `prefers-reduced-motion`.
- **Performance:** rotas com `lazy` + `Suspense`; `staleTime` de 30 s para listas/detalhes; busca com debounce e `AbortSignal`; sem leitura de layout no render; limite de 50 linhas por página (sem virtualização); skeletons evitam CLS; fontes com `font-display: swap`.
- **Conteúdo:** instruções de até 20.000 caracteres não quebram layout (`max-w-[72ch]`, `break-words`, scroll interno quando necessário); nomes/descrições truncados com `title`/`line-clamp`.
- **Segurança:** sem `dangerouslySetInnerHTML`; nenhum token/segredo no bundle; `VITE_*` só com valores públicos; modo mock não silencioso.
- **Erros:** mensagens legíveis com próxima ação; erros inesperados viram toast "Não foi possível… Tente novamente."; nunca exibir stack/SQL.
- **i18n:** pt-BR fixo, mas datas/números/relativos sempre via `Intl`; copy centralizada em `lib/copy.ts` quando reutilizada.
- **Compatibilidade:** últimas 2 versões de Chrome, Firefox, Safari e Edge; sem APIs não suportadas sem fallback (`Intl.supportedValuesOf`).
- **Observabilidade:** nenhuma telemetria; `console.error` apenas em dev para falhas de mock/handler.

## 11. Critérios de aceite

- **CA-01** — `apps/web` existe, sobe com `bun run --filter=web dev` na porta 5173 e é referenciado pelo Turborepo; `bun run build` gera `apps/web/dist`.
- **CA-02** — `/` redireciona para `/agents`; a lista renderiza 10 agentes do seed com contagem, tabela no desktop e cartões no mobile (verificável por viewport).
- **CA-03** — Busca, status e gatilho filtram a lista, aparecem na URL e sobrevivem a reload; "Limpar filtros" remove todos e volta à página 1.
- **CA-04** — Paginação navega e reflete `page`/`pageSize` na URL; `pageSize=50` é aceito e valores inválidos caem para 20.
- **CA-05** — Clicar no nome abre `/agents/:id`; o menu de ações não navega; o detalhe mostra dados e abas, com `?tab=` refletindo a aba ativa e deep-link funcionando.
- **CA-06** — Criar agente com dados válidos e sem configuração resulta em `POST /agents` único, toast de sucesso e detalhe aberto com configuração `MANUAL`/`UTC` v1.
- **CA-07** — Criar com configuração preenchida envia o bloco `config` no mesmo `POST`, com `cronExpression: null` quando `MANUAL`.
- **CA-08** — Nome duplicado retorna `409` e a mensagem aparece no campo nome; nenhum toast genérico substitui o erro de campo.
- **CA-09** — Validações clientes impedem envio de nome vazio, instruções vazias, `temperature` fora de 0–2, `maxTokens` inválido, cron ausente/inválida para `CRON`, cron presente para `MANUAL`, timezone inválida e `settings` inválido/maior que 16 KB.
- **CA-10** — Editar dados envia apenas campos alterados (`PATCH`), não cria configuração, atualiza `updatedAt` e respeita o guard de alterações não salvas.
- **CA-11** — Nova versão de configuração parte dos valores ativos, cria `version = N+1`, desativa a anterior e atualiza detalhe/histórico.
- **CA-12** — Histórico lista versões paginadas, marca a ativa, abre detalhes em `Sheet` e permite ativar outra versão com confirmação; a versão ativa não mostra ação "Ativar".
- **CA-13** — Duplicar exige nome novo, copia descrição/instruções/configuração ativa em um único `POST` e navega para a cópia; nome duplicado mostra `409`.
- **CA-14** — Alternar status via `PATCH` atualiza badge, lista e detalhe; pausar pede confirmação e o texto deixa claro que a configuração não muda.
- **CA-15** — Excluir exige confirmação com o nome; em `204`, remove da lista, volta para `/agents` e mostra toast; falha mantém o diálogo.
- **CA-16** — Estados de carregamento, vazio real, vazio de busca, erro de leitura e 404 existem e são visualmente distintos; erro de leitura permite tentar novamente.
- **CA-17** — Modo `mock` inicia o worker e exibe o badge "Dados simulados"; modo `real` não registra o worker e chama `VITE_API_URL`; produção default é `real`.
- **CA-18** — A interface passa nos portões: `bun run --filter=web lint`, `check-types`, `test`, `build` e o smoke `test:e2e`; `bun run lint`, `check-types`, `format` e `build` na raiz passam.
- **CA-19** — Navegação por teclado percorre shell, filtros, tabela/cartões, abas, formulários e diálogos; foco visível; overlays devolvem foco; skip link funciona.
- **CA-20** — Contraste e tipografia seguem os tokens da seção 9.2; nenhuma cor hardcoded em componentes (`bg-blue-500` etc.); tema dark com `color-scheme: dark` e `theme-color`.
- **CA-21** — Layout de 360 px não apresenta scroll horizontal; formulários usam barra fixa com safe-area; tabela vira cartões abaixo de 768 px.
- **CA-22** — Datas/números usam `Intl`; instruções e `settings` são renderizados como texto; IDs longos usam `truncate`/mono; listas longas não quebram o layout.

## 12. Testes e QA

### Unitários e de componente (Vitest + Testing Library + jsdom)

- Schemas de agente e configuração: todas as regras RN-01..03, incluindo `settings` (JSON inválido, array, > 16 KB), cron e timezone.
- Mapeamento de erros: `ApiErrorBody` string/array, `409` → campo nome, `400` por campo, fallback para toast.
- `agents.api.ts`: paths, query string, corpo, `AbortSignal` e tratamento de `204`/sem corpo, com MSW Node.
- Lista: renderização de tabela/cartões, filtros e URL state, paginação, estados vazio/erro/loading (com `Suspense`/skeletons).
- Formulário de agente: validação inline, campos condicionais, submit bloqueado durante mutação, guard de dirty.
- Formulário de configuração: alternância `MANUAL`/`CRON`, pré-preenchimento, contador de bytes, conversão de vazios para `null`.
- Detalhe: abas deep-link, copiar instruções, histórico, confirmação de ativação, exclusão.
- Acessibilidade mínima: nomes acessíveis de botões de ícone, labels, `aria-live` no toast, títulos de overlays.

### Smoke e2e (Playwright, modo mock)

Um único fluxo: abrir `/agents` → criar agente → conferir detalhe → criar nova versão de configuração → reativar a versão anterior → editar nome → excluir. Rodar em 1280×800 e em 390×844 (mobile) para validar responsividade do fluxo principal.

### Portões (`.docs/QA.md`)

```sh
bun run lint
bun run check-types
bun run format
bun run --filter=web test
bun run --filter=web test:e2e
bun run build
```

> O modo `real` não é testável nesta entrega porque a API da spec 001 não existe. Ele é verificado por inspeção (worker não registrado, base URL correta) e por contrato no MSW; o smoke real fica documentado para a iteração da spec 001.

## 13. Riscos e dependências

- **API 001 não implementada (bloqueio do modo real):** toda a integração nasce contra o contrato e o mock. Mitigação: MSW fiel ao contrato, tipos únicos e uma seção de QA manual para quando a API subir.
- **Deriva de contrato:** a UI pode divergir do backend real. Mitigação: handlers e cliente compartilham os mesmos tipos; ao implementar a 001, rodar o smoke em modo real e ajustar apenas `types.ts`/`api-client`.
- **Tailwind v4 + shadcn (base/preset):** APIs e estrutura podem diferir do conhecimento prévio. Mitigação: usar o CLI instalado, ler `components.json`/docs gerados e não reescrever componentes à mão.
- **`turbo.json` com outputs de Next:** build do Vite pode não ser cacheado corretamente. Mitigação: ajustar `outputs` para `dist/**` após consultar os docs embutidos do `turbo` instalado.
- **Preset TS para Vite ausente:** `packages/typescript-config` não tem preset de app Vite. Mitigação: criar `vite.json` e usá-lo no `tsconfig.app.json`.
- **CORS em produção:** dev usa proxy, produção não. Mitigação: documentar same-origin/reverse proxy ou habilitar CORS na API.
- **Fuso horário:** `Intl.supportedValuesOf('timeZone')` pode variar e não incluir `UTC`. Mitigação: adicionar `UTC` manualmente e permitir fallback de texto com validação por `Intl.DateTimeFormat`.
- **Cron no cliente:** validação pode divergir do `cron` do backend. Mitigação: servidor é a fonte da verdade; cliente valida formato e exibe erro do servidor.
- **Instruções grandes:** 20.000 caracteres em textarea controlado pode custar. Mitigação: sem preview ao vivo, contador simples e `Field` com `aria-describedby`.
- **Sem autenticação:** a UI não deve ser exposta publicamente. Mitigação: documentar como MVP interno.
- **Fontes:** usar `@fontsource` para não depender de CDN e evitar FOUT agressivo; `font-display: swap`.

## 14. Decisões e Q&As

### Entrevista (`feature-concept`)

1. **Dependência da API:** contrato + MSW. A UI é implementada agora com mocks fiéis ao contrato da spec 001 e `VITE_API_MODE=real` para quando a API existir. Evita duplicar backend e destrava o frontend.
2. **Funcionalidades:** CRUD + configuração versionada. Execução, agendamento e histórico de execuções ficam fora (não existem na API).
3. **Telas:** conjunto completo de gestão — lista com busca/filtros/paginação, detalhe com abas, criar/editar, excluir, ativar versão, duplicar e alternar status.
4. **Marca:** "Agents Studio", centralizada em constante para troca futura.
5. **Direção visual:** operacional denso; aprovada a direção "bancada de instrumentos" (tinta, osso, latão, serifa + sans + mono para dados).
6. **Testes:** unitários/componente com Vitest + RTL e smoke Playwright em modo mock.

### Defaults aceitos

- **Stack de dados:** React Router (data router), TanStack Query, react-hook-form + Zod, fetch nativo. Sem Redux/Zustand.
- **UI kit:** shadcn/ui com Tailwind v4, ícones `lucide-react`, toasts `sonner`.
- **Idioma:** pt-BR, datas/números via `Intl`.
- **Criação:** um único `POST /agents` incluindo `config` quando preenchida.
- **Edição:** dados e configuração separados; configuração sempre versionada.
- **Duplicação:** `GET` do detalhe + `POST` com dados e configuração ativa; novo nome obrigatório.
- **Paginação:** 20/50 por página; sem virtualização e sem ordenação por coluna (contrato).
- **Modo:** `mock` default em dev, `real` default em produção; badge visível quando mock.
- **API base:** `/api` com proxy de dev; `VITE_API_URL` sobrescreve.
- **Sem auth:** MVP interno, sem guardas de rota.
- **Sem tema claro, sem i18n multi-idioma, sem command palette, sem diff.**

### Questões em aberto (não bloqueiam esta spec)

- Quando a spec 001 for implementada: validar CORS/deploy e rodar o smoke em modo real.
- Definir se o contrato será extraído para um pacote compartilhado (`packages/agents-contract`) quando houver API real.
- Avaliar command palette e diff de configurações em uma spec futura de produtividade.

## 15. Referências

- [`agents-crud.md`](./agents-crud.md) — contrato REST, modelo de dados e regras de negócio.
- `.docs/ARCHITECTURE.md` — estrutura, stack e Implementado vs. Alvo.
- `.docs/BUSNIESS.md` — domínio de agentes.
- `.docs/DEVELOPMENT.md` — comandos, portas e convenções.
- `.docs/QA.md` — portões de qualidade.
- `.docs/RULES.md` — ciclo de specs, planos, ADRs e commits.
- `.agents/skills/frontend-design/SKILL.md` — direção visual.
- `.agents/skills/web-design-guidelines/SKILL.md` — regras de interface e acessibilidade.
- `.agents/skills/shadcn/SKILL.md` — composição e regras do shadcn/ui.
- `.agents/skills/feature-concept/SKILL.md` — entrevista de requisitos.
- `packages/typescript-config/` — configs TS compartilhadas.
