/**
 * Removes all messages and their attached images from one conversation.
 * The conversation document and its title are intentionally preserved.
 */
export declare function clearConversationMessages(userId: string, conversationId: string): Promise<{
    deletedMessages: number;
}>;
/**
 * Permanently removes every conversation belonging to the user,
 * along with messages, attached GridFS images, and Qdrant memories.
 */
export declare function clearUserConversationHistory(userId: string): Promise<{
    deletedConversations: number;
    deletedMessages: number;
}>;
//# sourceMappingURL=conversation-maintenance.service.d.ts.map