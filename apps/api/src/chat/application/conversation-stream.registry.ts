export class ConversationStreamRegistry {
  private readonly active = new Set<string>();

  tryAcquire(conversationId: string) {
    if (this.active.has(conversationId)) return false;

    this.active.add(conversationId);
    return true;
  }

  release(conversationId: string) {
    this.active.delete(conversationId);
  }

  isActive(conversationId: string) {
    return this.active.has(conversationId);
  }
}
