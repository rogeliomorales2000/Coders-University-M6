import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
} from "./chat.api";
import type { ConversationDetail } from "./types";

export const chatKeys = {
  all: ["chat"] as const,
  conversationLists: (agentId: string) =>
    [...chatKeys.all, agentId, "conversations"] as const,
  conversationList: (agentId: string) =>
    [...chatKeys.conversationLists(agentId), "list"] as const,
  conversationDetails: (agentId: string) =>
    [...chatKeys.all, agentId, "conversation"] as const,
  conversationDetail: (agentId: string, conversationId: string) =>
    [...chatKeys.conversationDetails(agentId), conversationId] as const,
};

export function useConversations(agentId: string, enabled = true) {
  return useQuery({
    queryKey: chatKeys.conversationList(agentId),
    queryFn: ({ signal }) => listConversations(agentId, signal),
    enabled: Boolean(agentId) && enabled,
  });
}

export function useConversation(
  agentId: string,
  conversationId: string | null,
  enabled = true,
) {
  return useQuery({
    queryKey: chatKeys.conversationDetail(agentId, conversationId ?? ""),
    queryFn: ({ signal }) =>
      getConversation(agentId, conversationId as string, signal),
    enabled: Boolean(agentId) && Boolean(conversationId) && enabled,
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      agentId,
      title,
    }: {
      agentId: string;
      title?: string | null;
    }) => createConversation(agentId, title),
    onSuccess: (conversation) => {
      const detail: ConversationDetail = {
        ...conversation,
        messages: [],
      };

      queryClient.setQueryData(
        chatKeys.conversationDetail(conversation.agentId, conversation.id),
        detail,
      );
      void queryClient.invalidateQueries({
        queryKey: chatKeys.conversationList(conversation.agentId),
      });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      agentId,
      conversationId,
    }: {
      agentId: string;
      conversationId: string;
    }) => deleteConversation(agentId, conversationId),
    onSuccess: (_result, { agentId, conversationId }) => {
      queryClient.removeQueries({
        queryKey: chatKeys.conversationDetail(agentId, conversationId),
      });
      void queryClient.invalidateQueries({
        queryKey: chatKeys.conversationList(agentId),
      });
    },
  });
}
