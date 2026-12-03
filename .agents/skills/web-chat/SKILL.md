---
name: web-chat
description: Aplica web chat entre os usuários cadastrados da aplicação, com lista de amigos/conexões, presença online e compartilhamento de conversas com agentes por escolha explícita do usuário. Use quando o usuário pedir para "criar web chat", "chat entre usuários", "chat online para os usuários", "conectar amigos na plataforma", "permitir que usuários troquem mensagens", "compartilhar conversa com outro usuário", "importar conversa de agente para o chat", ou citar esta skill pelo nome. Também use quando uma spec em ./.specs/ falar em chat entre usuários, NÃO-amigos, presença, ou compartilhamento de conversa. NÃO use para o chat com experts/agentes (esse é o slice experts, já existente).
---

# Web Chat

Aplica **chat entre pessoas**, não entre pessoa e agente. O slice `experts` já faz
pessoa↔agente; esta skill constrói pessoa↔pessoa em cima do mesmo `users` e da
mesma sessão.

O usuário pede cinco coisas neste conjunto: chat online, amigos, compartilhamento
de conversa com agente, interação por escolha, e o nome da skill `web-chat`.
Todas têm uma propriedade em comum que manda em todo o resto: **é escolha do
usuário**. Nada acontece por_accidente.

## Entrada

- `./AGENTS.md` — contrato operacional.
- `.docs/ARCHITECTURE.md`, `.docs/RULES.md`, `.docs/QA.md` — processo e portões.
- `.docs/DESING*.md` — se a feature tocar UI.
- `./.specs/` — a spec, se existir. Esta skill **também pode ser o caminho de
  entrada**: se o pedido vier solto, carregue `feature-concept` antes e crie a
  spec com `create-spec`.

## Fluxo

### 1. Adquirir contexto

Leia `AGENTS.md`, `ARCHITECTURE.md`, `RULES.md` e `QA.md`. Depois leia o código
que existe e é reutilizável, porque o chat de pessoas se apoia em quatro peças
que já estão prontas:

| Peça                 | Onde                                                                              | Por que importa                                                   |
| -------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Sessão e cookie      | `apps/api/lib/auth/sessions.ts`, `apps/api/src/experts/interface/require-user.ts` | `requireUser` já resolve o usuário. Não crie autenticação nova.   |
| Conversas com agente | tabelas `conversations` e `messages`                                              | São o insumo do compartilhamento.                                 |
| Streaming            | `apps/api/src/experts/interface/chat.request-handler.ts`                          | O padrão de SSE do repo já existe. Reutilize o formato de evento. |
| UI do console        | `apps/app/src/pages/app/HomePage.tsx`                                             | Define a linguagem visual (console, `font-mono`, tema claro).     |

### 2. Travar requisitos com feature-concept

**Obrigatório** (ver `RULES.md`). Não implemente as cinco partes sem antes
resolver as decisões abaixo, porque cada uma tem um default seguro e um
perigoso, e adivinhar errado custa retrabalho em banco.

#### 2.1 O que é "amigo"

O pedido diz "usuários que se conectam como amigos". Isso **não** define
relação. Duas respostas, e elas mudam o banco:

- **Pedido mútuo** (recomendado): `A` pede, `B` aceita, e só depois existe
  vínculo. Sem aceite, ninguém entra na lista do outro, o que evita spam e
  convites em massa para quem não pediu.
- **Seguir unilateral**: mais simples (uma tabela só), mas permite montar lista
  de alvos a partir de quem se cadastrou. Para produto social, isso é vetor de
  abuso.

Se o usuário disser "decida você", escolha **pedido mútuo** e registre na spec.

#### 2.2 "Online" significa o quê

"Online" é ambíguo e a diferença custa infraestrutura:

- **Online = aba aberta no chat** (recomendado). O usuário tem um heartbeat, e o
  status expira em ~60s sem sinal. Não exige WebSocket.
- **Online = conectado à plataforma inteira**. Precisa de presença global e
  custa mais; raramente é o que se quer.

O default é o primeiro: heartbeat no endpoint do chat, com expiração, para
desconexão abrupta não deixar ninguém "online" para sempre.

#### 2.3 WebSocket ou polling

- **SSE para envio, polling curto para leitura** (recomendado): casa com o
  padrão de streaming que o repo já usa e atravessa proxy HTTP sem
  configuração extra.
- **WebSocket**: entrega melhor, mas exige plano de upgrade em proxy, deploy e
  teste. Não escolha sem o usuário pedir.

#### 2.4 Compartilhar conversa é cópia ou referência

Este é o ponto que mais importa e o que mais gera mal-entendido.

- **Referência** (recomendado): o compartilhamento guarda `conversation_id` e a
  permissão. O conteúdo continua sendo o do dono. Se o dono editar ou apagar,
  o compartilhamento reflete. Menos dado duplicado.
- **Cópia**: o conteúdo é duplicado no momento do compartilhamento. O dono
  pode apagar depois e a cópia continua viva. Isso é vazamento por desenho.

Escolha referência, e trate "apagar a conversa" como apagar também o
compartilhamento.

#### 2.5 O que pode ser compartilhado

**Não aceite o pedido como "compartilhe a conversa" sem verificar o conteúdo.**
As conversas com agente podem conter:

- trechos de documentos que o usuário conectou via RAG (`connections`,
  `document_chunks`), que são material da empresa dele;
- dados de mercado e de operação cripto, incluindo nomes de pares e valores;
- nomes, e-mails e telefones de terceiros citados em conversa.

Compartilhar é um ato de publicação. Trate assim:

- **Sempre por escolha explícita, item a item**, nunca "compartilhar tudo" como
  default.
- **Pré-visualização antes de publicar**: a tela mostra o que será
  compartilhado, com a possibilidade de remover mensagens.
- **Cancelar remove o acesso**: destinatário não pode copiar para fora, e a
  revogação tem de valer no mesmo instante em que é pedida.

Se o usuário pedir "compartilhar automaticamente toda conversa", explique o
risco antes de implementar e registre a decisão na spec.

### 3. Modelar o banco

Migrations em `apps/api/migrations/`, numeradas sequencialmente, em Flyway
(registro em `schema_migrations`). Ver `scripts/db-migrate.ts` e a migration
`012_exchange_connections.sql` como exemplo de padrão.

Tabelas mínimas, todas com FK e `on delete` explícito:

```
chat_friendships   from_user_id, to_user_id, status(pending|accepted), created_at
                   unique(from_user_id, to_user_id)
chat_rooms         id, owner_id, title, created_at
chat_members       room_id, user_id, joined_at        unique(room_id, user_id)
chat_messages      id, room_id, user_id, content, created_at
chat_presence      user_id, last_seen_at               primary key(user_id)
chat_shares        id, conversation_id, owner_id, room_id, created_at, revoked_at
```

Regras que não podem ser esquecidas:

- `chat_shares` guarda a conversa **por referência** e tem `revoked_at`. Sem
  essa coluna, revogar acesso vira apagar linha e o histórico perde o registro
  de que houve compartilhamento.
- Toda consulta de `chat_messages` filtra por `room_id` **e** por
  `chat_members` do solicitante. Esconder o botão de sala no front não é
  autorização: o servidor precisa recusar.
- `chat_presence` tem FK para `users` com cascade, então presença não sobrevive
  a usuário removido. Ainda assim a expiração por tempo precisa existir: FK
  resolve conta apagada, não conta morta.

### 4. API

Rotas em `apps/api/app/api/v1/chat/`, cada uma com `requireUser` e `withMetrics`
(ver `lib/observability/metrics.ts` e uma rota de `experts` como padrão).

```
POST   /api/v1/chat/friendships        pede vínculo
POST   /api/v1/chat/friendships/:id/accept
DELETE /api/v1/chat/friendships/:id
GET    /api/v1/chat/friendships        lista vínculos aceitos
GET    /api/v1/chat/rooms              salas do usuário
POST   /api/v1/chat/rooms              cria sala
GET    /api/v1/chat/rooms/:id/messages  histórico paginado
POST   /api/v1/chat/rooms/:id/messages  envia (SSE para a resposta)
POST   /api/v1/chat/presence            heartbeat
POST   /api/v1/chat/shares              compartilha conversa com a sala
DELETE /api/v1/chat/shares/:id          revoga o compartilhamento
```

Erros: `401` sem sessão, `403` não-membro (nunca revelar se a sala existe —
responder `404` para sala que o solicitante não pode ver evita vazar o
identificador), `404` não encontrado, `422` payload inválido.

### 5. Frontend

Rota `/app/chat` e botão de entrada seguindo o padrão que já existe em
`HomePage.tsx` e `App.tsx`. Componentes em `apps/app/src/pages/app/`.

Regras de UI que não são negociáveis aqui:

- O estado vazio diz o que fazer ("escolha um amigo" ou "convide alguém"), não
  mostra tela quebrada.
- Indicador de presença tem rótulo textual acessível, não só cor. "Online" só
  por cor falha em leitor de tela e em daltônico.
- A tela de compartilhamento lista as mensagens com caixa de seleção, e o botão
  de publicar mostra a contagem do que vai sair.
- Ao revogar, o conteúdo compartilhado sai da tela de quem recebeu.

### 6. Testes

O mínimo honesto:

- Autorização: solicitante não-membro recebe recusa e **nenhuma** mensagem
  volta no corpo da resposta.
- Isolamento: sala de A não aparece para B, e o teste passa `userId` de B
  tentando ler mensagens de A.
- Revogação: depois de revogar, o destinatário não recebe mais o conteúdo.
- Presença: expirada sem heartbeat deixa de aparecer como online.
- Compartilhamento: conversa que não é do solicitante não pode ser compartilhada.

Rodar a suíte com `bun run --cwd apps/api test`, e os testes de rota com
`callRoute` de `apps/api/tests/crypto-transport-retry.ts` quando a rota tocar
terceiro, porque esse helper trata queda de rede sem mascarar falha de lógica.

### 7. Portões de QA e entrega

Execute o que `QA.md` mandar (`lint`, `check-types`) e registre o resultado de
fato. Se o plano mudar no caminho, atualize `./.plans/<spec>-plan.md`.

## Limites desta skill

- **Não** cria autenticação nova. Reusa sessão e `requireUser`.
- **Não** toca o chat com experts. É o slice `experts`.
- **Não** envia push ou email. Online/offline é heartbeat; notificação é outra
  feature.
- **Não** implementa compartilhamento automático. Compartilhamento é ato
  deliberado.
- **Não** entrega sem os testes de autorização e revogação. Sem eles, a feature
  é um vazamento esperando para acontecer.

## Lembrete operacional

- **Faça**: arquivos reais, testes rodando, portões executados.
- Se o usuário não responder a uma decisão de 2.2, use o default seguro e
  registre na spec; se a decisão for de produto mesmo (quem pode ver o quê),
  pergunte uma vez e siga.
