# ADR 0008: Roteamento automático de agente para chat global via LLM com fallback

- Status: Parcialmente substituída pela [ADR 0009](./0009-chat-global-ai-sdk-router.md)
- Data: 2026-12-08

> **Nota (2026-12-10):** a ADR 0009 mantém o endpoint, a elegibilidade, o fallback determinístico e a thread em memória, mas substitui a decisão de **não** adotar o Vercel AI SDK. O AI SDK passa a ser usado exclusivamente no roteamento; o engine de chat/SSE continua em LangChain + Ollama.

## Contexto

A spec `chat-global-auto-route.md` define uma rota `/chat` no web onde o usuário envia um prompt e o sistema seleciona automaticamente um agente elegível, executa o chat e faz streaming da resposta (padrão SSE já existente). Era necessário decidir: (1) onde fazer o roteamento (frontend vs backend), (2) estratégia de escolha do agente e (3) contrato de API.

## Decisão

1. **Endpoint dedicado no backend**: `POST /chat/route` (em `apps/api`, módulo `chat`), recebendo `{ prompt }` e retornando `{ agentId, reason? }`. A autenticação/autorização segue o mesmo modelo das rotas de chat existentes (guard global/cookie conforme aplicação).
2. **Estratégia de seleção**: LLM classificador usando lista de agentes **elegíveis** (status `ACTIVE` e com configuração ativa), enviando ao modelo nomes, descrições e resumo das instruções. Resposta esperada em JSON `{ "agentId": ... }`.
3. **Fallback determinístico**: se o LLM falhar, retornar JSON inválido ou indicar agente não elegível, usar o **primeiro agente elegível** ordenado por `name` (asc, comparável de forma estável) e depois `id` (asc). Se não houver elegíveis, retornar erro de domínio `NoEligibleAgentError` mapeado para HTTP 404.
4. **Streaming no cliente**: manter o padrão atual (SSE/fetch incremental do chat por agente); **não** adotar Vercel AI SDK nesta entrega.
5. **Continuidade de thread**: no frontend (`/chat`), thread em memória; se o agente roteado mudar entre mensagens, criar nova conversa no backend para o novo agente (não misturar contexto entre agentes).

## Consequências

- Latência adicional na primeira etapa (chamada de classificação) antes do stream do chat; mitigado por prompt curto e fallback rápido.
- Custo de chamadas LLM para roteamento; aceitável para MVP; pode ser otimizado futuramente (cache, regras, ou modelo menor).
- Reutiliza `ChatModelPort` e infraestrutura existente; classificador usa o mesmo provider configurado (fallback/DEFAULT do projeto).
- Frontend fica mais simples: uma rota dedicada `/chat` fora do `AppShell`, com lógica de estado local e reutilização do fluxo de stream/conversas por agente.

## Alternativas consideradas

- **Roteamento no frontend** (enviar lista de agentes ao cliente e decidir lá): descartado por expor metadados/instruções desnecessariamente e dificultar uso de LLM server-side com controle de custos/segredos.
- **Regras/palavras-chave** como única estratégia: descartado nesta entrega por menor flexibilidade; pode ser adicionado como camada antes do LLM futuramente.
- **Vercel AI SDK no web**: adiado para evitar nova dependência e mudança de contrato nesta iteração.
