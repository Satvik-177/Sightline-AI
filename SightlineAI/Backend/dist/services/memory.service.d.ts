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
interface GetUserMemoriesParams {
    userId: string;
    cursor?: string;
    limit?: number;
}
interface DeleteUserMemoryParams {
    userId: string;
    messageId: string;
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
export declare function getUserMemories(params: GetUserMemoriesParams): Promise<{
    memories: {
        id: string;
        messageId: string;
        conversationId: string;
        content: string;
        createdAt: string;
    }[];
    nextCursor: string | null;
}>;
export declare function deleteUserMemory(params: DeleteUserMemoryParams): Promise<void>;
export {};
//# sourceMappingURL=memory.service.d.ts.map