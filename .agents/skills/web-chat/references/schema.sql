-- Chat entre usuários:friendships, salas, mensagens, presença e compartilhamento.
--
-- Copie e renomeie com o próximo número disponível em
-- apps/api/migrations/. Aplique com `bun run db:migrate`.
--
-- Convenções deste arquivo:
--   - tudo com FK explícita e `on delete` explícito;
--   - `public.` explícito, como nas migrations anteriores;
--   - índice para toda coluna usada em filtro de listagem;
--   - chave única onde a regra de negócio já é "só um".

-- Vínculo entre usuários. Pedido mútuo: nasce 'pending' e só vira 'accepted'
-- quando o destinatário aceita.
--
-- Unique em (from_user_id, to_user_id) impede pedido duplicado no mesmo
-- sentido. Para impedir A pedir a B e B pedir a A ao mesmo tempo, a checagem é
-- feita na aplicação, sobre as duas direções.
create table if not exists public.chat_friendships (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references public.users (id) on delete cascade,
  to_user_id uuid not null references public.users (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (from_user_id, to_user_id),
  check (from_user_id <> to_user_id)
);

-- Busca de vínculos por usuário, nos dois sentidos. Uma consulta de listagem
-- sempre checa os dois lados, então o índice precisa cobrir os dois.
create index if not exists chat_friendships_from_idx
  on public.chat_friendships (from_user_id, status);

create index if not exists chat_friendships_to_idx
  on public.chat_friendships (to_user_id, status);

-- Sala de conversa. "Sala" e não "amizade": o chat é em grupo, e uma conversa
-- direta é a sala com duas pessoas dentro. Isso evita duplicar o modelo para
-- mensagem privada.
create table if not exists public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users (id) on delete cascade,
  title text,
  is_direct boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists chat_rooms_owner_idx
  on public.chat_rooms (owner_id);

-- Membership. É esta tabela que autoriza: toda leitura de mensagem confirma o
-- solicitante aqui, e não apenas que ele conhece o room_id.
create table if not exists public.chat_members (
  room_id uuid not null references public.chat_rooms (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (room_id, user_id)
);

create index if not exists chat_members_user_idx
  on public.chat_members (user_id);

-- Mensagem do chat entre pessoas.
--
-- `role` não existe aqui, ao contrário de `messages`: em chat entre pessoas,
-- todo autor é 'user' no sentido do banco de usuários. Guardar 'assistant'
-- seria permitir que uma mensagem pareça vir de agente, e quem lê precisa poder
-- confiar em quem escreveu.
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.chat_rooms (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

-- Histórico sempre pagina por (sala, tempo). Índice composto evita o sort.
create index if not exists chat_messages_room_created_idx
  on public.chat_messages (room_id, created_at desc);

-- Presença.
--
-- Uma linha por usuário, com `last_seen_at`. Online é derivado do tempo, não
-- gravado como boolean: um 'online' persistido sobrevive a queda de conexão e
-- vira status fantasma.
create table if not exists public.chat_presence (
  user_id uuid primary key references public.users (id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

-- Compartilhamento de conversa de agente com uma sala.
--
-- Guarda REFERÊNCIA, não cópia. Se o dono editar ou apagar a conversa, o
-- compartilhamento reflete. Uma cópia seria vazamento por desenho: apagar a
-- conversa original deixaria a cópia viva.
--
-- `revoked_at` não é opcional. Sem a coluna, revogar acesso significa apagar a
-- linha e o sistema perde o registro de que aquilo chegou a ser compartilhado.
create table if not exists public.chat_shares (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  owner_id uuid not null references public.users (id) on delete cascade,
  room_id uuid not null references public.chat_rooms (id) on delete cascade,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- Um dono compartilha a mesma conversa com a mesma sala uma vez.
create unique index if not exists chat_shares_unique_active
  on public.chat_shares (conversation_id, room_id)
  where revoked_at is null;

create index if not exists chat_shares_room_idx
  on public.chat_shares (room_id);

-- Compartilhamento só sai de conversa que é do dono. O índice cobre o filtro
-- de listagem da tela de "o que eu compartilhei".
create index if not exists chat_shares_owner_idx
  on public.chat_shares (owner_id, created_at desc);