import type {
  ChatMessage,
  ChatMessageRole,
  ChatMessageStatus,
  ConversationDetail,
  ConversationSummary,
} from "@/features/chat/api/types";

export interface MockConversation {
  id: string;
  agentId: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

const triageAgentId = "0a000000-0000-4000-8000-000000000001";
const meetingAgentId = "0a000000-0000-4000-8000-000000000002";

function conversationId(index: number) {
  return `0b000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

function messageId(conversationIndex: number, messageIndex: number) {
  return `0d000000-0000-4000-8000-${String(
    conversationIndex * 100 + messageIndex,
  ).padStart(12, "0")}`;
}

function seedMessage(
  conversationIndex: number,
  messageIndex: number,
  role: ChatMessageRole,
  content: string,
  createdAt: string,
  status: ChatMessageStatus = "COMPLETE",
  errorMessage: string | null = null,
): ChatMessage {
  return {
    id: messageId(conversationIndex, messageIndex),
    conversationId: conversationId(conversationIndex),
    role,
    content,
    status,
    errorMessage,
    model: role === "ASSISTANT" ? "qwen3:4b-instruct-2507-q4_K_M" : null,
    createdAt,
    updatedAt: createdAt,
  };
}

function seedConversations(): MockConversation[] {
  return [
    {
      id: conversationId(1),
      agentId: triageAgentId,
      title: "Triagem do chamado #4821",
      createdAt: "2026-11-16T13:20:00.000Z",
      updatedAt: "2026-11-16T13:22:00.000Z",
      messages: [
        seedMessage(
          1,
          1,
          "USER",
          "Analise o chamado #4821 e diga a prioridade.",
          "2026-11-16T13:20:00.000Z",
        ),
        seedMessage(
          1,
          2,
          "ASSISTANT",
          [
            "**Resumo:** o cliente relata indisponibilidade intermitente no painel de faturas.",
            "",
            "### Prioridade sugerida",
            "- **Alta**, porque o fluxo de cobrança está bloqueado.",
            "- Encaminhar para o time de **Plataforma**.",
            "",
            "> Próximo passo: solicitar o horário exato das falhas e o ID da conta.",
          ].join("\n"),
          "2026-11-16T13:21:00.000Z",
        ),
        seedMessage(
          1,
          3,
          "USER",
          "Quem deve assumir o atendimento?",
          "2026-11-16T13:21:30.000Z",
        ),
        seedMessage(
          1,
          4,
          "ASSISTANT",
          "O atendimento deve ficar com **Suporte N1** até a confirmação do erro, depois escalar para **Plataforma**.",
          "2026-11-16T13:22:00.000Z",
        ),
      ],
    },
    {
      id: conversationId(2),
      agentId: meetingAgentId,
      title: "Reunião de produto — 12/11",
      createdAt: "2026-11-15T18:00:00.000Z",
      updatedAt: "2026-11-15T18:04:00.000Z",
      messages: [
        seedMessage(
          2,
          1,
          "USER",
          "Resuma a reunião de produto e destaque os riscos.",
          "2026-11-15T18:00:00.000Z",
        ),
        seedMessage(
          2,
          2,
          "ASSISTANT",
          [
            "### Decisões",
            "1. Priorizar o onboarding assistido.",
            "2. Adiar a integração de voz para o próximo trimestre.",
            "",
            "### Riscos",
            "- Dependência do time de dados para os novos relatórios.",
            "- Prazo curto para a migração de autenticação.",
          ].join("\n"),
          "2026-11-15T18:04:00.000Z",
        ),
      ],
    },
  ];
}

let conversations: MockConversation[] = seedConversations();

export function resetMockChatStore() {
  conversations = seedConversations();
}

export function listMockConversations(agentId: string): ConversationSummary[] {
  return conversations
    .filter((conversation) => conversation.agentId === agentId)
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    )
    .map((conversation) => {
      const lastMessage = conversation.messages.at(-1) ?? null;

      return {
        id: conversation.id,
        agentId: conversation.agentId,
        title: conversation.title,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        messageCount: conversation.messages.length,
        lastMessagePreview: lastMessage
          ? lastMessage.content.replace(/\s+/g, " ").trim().slice(0, 160)
          : null,
      };
    });
}

export function createMockConversation(
  agentId: string,
  title: string | null,
): ConversationSummary {
  const now = new Date().toISOString();
  const conversation: MockConversation = {
    id: crypto.randomUUID(),
    agentId,
    title,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };

  conversations = [conversation, ...conversations];

  return {
    id: conversation.id,
    agentId,
    title: conversation.title,
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
    lastMessagePreview: null,
  };
}

export function getMockConversation(
  agentId: string,
  id: string,
): MockConversation | undefined {
  return conversations.find(
    (conversation) =>
      conversation.id === id && conversation.agentId === agentId,
  );
}

export function deleteMockConversation(agentId: string, id: string) {
  const before = conversations.length;
  conversations = conversations.filter(
    (conversation) =>
      !(conversation.id === id && conversation.agentId === agentId),
  );
  return conversations.length < before;
}

export function appendMockMessage(
  conversationId: string,
  role: ChatMessageRole,
  content: string,
  options: {
    id?: string;
    status?: ChatMessageStatus;
    errorMessage?: string | null;
    model?: string | null;
  } = {},
): ChatMessage | undefined {
  const conversation = conversations.find((item) => item.id === conversationId);

  if (!conversation) return undefined;

  const now = new Date().toISOString();
  const message: ChatMessage = {
    id: options.id ?? crypto.randomUUID(),
    conversationId,
    role,
    content,
    status: options.status ?? "COMPLETE",
    errorMessage: options.errorMessage ?? null,
    model: options.model ?? null,
    createdAt: now,
    updatedAt: now,
  };

  conversation.messages.push(message);
  conversation.updatedAt = now;

  if (role === "USER" && !conversation.title) {
    conversation.title =
      content.replace(/\s+/g, " ").trim().slice(0, 60) || null;
  }

  return message;
}

export function presentMockConversation(
  conversation: MockConversation,
): ConversationDetail {
  return {
    id: conversation.id,
    agentId: conversation.agentId,
    title: conversation.title,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
    messages: [...conversation.messages],
  };
}
