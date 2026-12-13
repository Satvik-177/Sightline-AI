interface StoreMessageParams {
    userId: string;
    conversationId: string;
    messageId: string;
    role: "user" | "assistant";
    content: string;
    createdAt: Date;
}
interface RetrieveMemoryParams {
    userId: string;
    conversationId?: string;
    query: string;
    limit?: number;
}
export declare function storeMessageEmbedding(message: StoreMessageParams): Promise<string>;
export declare function retrieveRelevantMemories(params: RetrieveMemoryParams): Promise<{
    messageId: string;
    conversationId: string;
    role: "user";
    content: string;
    score: number;
    createdAt: string;
}[]>;
export {};
//# sourceMappingURL=memory.service.d.ts.map