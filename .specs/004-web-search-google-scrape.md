# Spec 004 — Busca na web (Google) via scraping por query (tool do agente)

> **Status:** Rascunho (aguardando implementação)  
> **Data:** 2026-11-25  
> **Pré-requisitos:** agentes/chat existentes no backend (`apps/api`) e console web (`apps/web`).

## 1. Resumo

Adicionar uma **tool** que realiza busca no Google a partir de uma `query` (string), usando **web scraping** (sem Google CSE API), retornando resultados estruturados para o agente (e opcionalmente renderizáveis no front). A execução ocorre no **backend**; o **frontend** pode exibir resultados quando o fluxo/conversa os incluir.

> **Atenção (riscos):** scraping do Google é frágil (mudanças de HTML), sujeito a bloqueios/CAPTCHA/rate limit e pode contrariar termos de uso. Esta spec assume aceite explícito desses riscos. Preferir CSE oficial em produção futura é recomendado.

## 2. Decisões fechadas (do alinhamento)

- **Local de execução:** backend (`apps/api`). Frontend pode renderizar resultados se a API/UI os expuser.
- **Método:** web scraping de resultados do Google a partir de `query` (parâmetro). **Não** usar Google CSE nesta versão.
- **Contrato de retorno (base):** lista de itens com ao menos `{ title, url, snippet }` e eco da `query` (campos adicionais opcionais). O agente pode formatar livremente na resposta ao usuário.
- **Logs:** registrar uso (query sanitizada/conforme política interna, timestamp, sucesso/falha, latência) sem armazenar conteúdo sensível desnecessário.
- **Permissões:** disponível para agentes no contexto atual (detalhar política fina em implementação se houver perfis). Sempre registrar auditoria mínima em logs.

## 3. Escopo

### 3.1 Incluído

- Endpoint ou tool interna no backend que recebe `query` (e opcionalmente `limit`, ex.: 1–10) e retorna resultados raspados.
- Normalização de erros (timeout, bloqueio, parsing falhou) em resposta estruturada.
- Testes unitários para parsing/normalização (com HTML fixture) quando aplicável.
- Documentação em `.docs/DEVELOPMENT.md` ou seção da feature sobre variáveis/comportamento e riscos.

### 3.2 Fora de escopo (esta spec)

- Google CSE API.
- Cache persistente avançado (pode ser fase 2).
- Proxy/rotação de IP gerenciada.
- UI dedicada complexa além do necessário para exibir resultados em conversa (se já existir padrão).

## 4. Contrato (definido)

### 4.1 Identidade da tool (proposta)

- Nome interno: `web_search_google` (descrição para o LLM: “busca resultados no Google a partir de uma query e retorna títulos, URLs e snippets”).
- Invocação: como **tool** disponível ao agente no fluxo de chat (integração LangChain/function-calling a detalhar no plano de implementação). Pode existir também endpoint HTTP interno para testes/admin, mas o uso principal é via agente.

### 4.2 Entrada

```json
{
  "query": "string (obrigatório, trim; min 1, max 500 caracteres)",
  "limit": "number opcional (inteiro 1..10, default 5)"
}
```

### 4.3 Saída (200)

```json
{
  "query": "string",
  "results": [{ "title": "string", "url": "string", "snippet": "string" }],
  "source": "google_scrape"
}
```

- Se não houver resultados confiáveis após parsing, retornar `{ "query", "results": [], "source": "google_scrape" }` (ou erro `502` se a página indicar bloqueio/CAPTCHA de forma clara — definir no implemento; preferir resposta estruturada quando possível).

### 4.4 Erros

- `400` query ausente/inválida (vazia após trim, excede max).
- `502` falha de obtenção/parsing/bloqueio detectado (mensagem segura).
- `504` timeout na requisição de scraping.

## 5. Requisitos não funcionais

- **Timeout** configurável via env (ex.: `WEB_SEARCH_SCRAPE_TIMEOUT_MS`, default 12000).
- **User-Agent** configurável (ex.: `WEB_SEARCH_USER_AGENT`), com default identificável.
- **Idioma/região:** não definidos nesta fase (pode usar padrão do Google). Parâmetros `hl`/`gl` ficam como melhoria futura.
- **Logs:** registrar `query` (truncada), `limit`, duração, status (ok/erro), código de erro; **não** logar HTML bruto por padrão.
- **Rate limiting:** fora do escopo inicial (pode ser adicionado depois).
- **Persistência no histórico:** não persistir resultados de busca como mensagens especiais nesta fase, a menos que o fluxo já faça; o agente incorpora ao contexto da resposta conforme necessário.

## 6. Critérios de aceite

- [ ] Dada uma `query` válida, o backend retorna lista estruturada com o contrato acima (pode ser vazia em caso de zero resultados parseáveis sem bloquear o agente).
- [ ] Queries inválidas retornam `400` com mensagem clara.
- [ ] Falhas de scraping/timeout retornam erro tratado (sem stack trace ao cliente).
- [ ] Existe pelo menos um teste automatizado de parsing/normalização com fixture HTML.
- [ ] Documentação atualizada (`.docs/DEVELOPMENT.md` ou seção da feature) com riscos, env vars e comportamento.

## 7. Open questions (restantes)

- Expor também `POST /tools/web-search` HTTP para debug/admin ou apenas tool interna? (recomendação: iniciar como tool interna; endpoint opcional depois).
- Política de cache curto (TTL em memória) para reduzir bloqueios? (fase 2).
