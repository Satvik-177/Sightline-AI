import { Queue } from "bullmq";
export interface EmbeddingJobData {
    userId: string;
    conversationId: string;
    messageId: string;
    role: "user" | "assistant";
    content: string;
    createdAt: string;
    requestId?: string | undefined;
}
export declare const embeddingQueue: Queue<EmbeddingJobData, any, string, EmbeddingJobData, any, string, import("bullmq").RedisQueueBackend, import("bullmq").ConnectionOptions>;
export declare function addEmbeddingJob(data: EmbeddingJobData): Promise<void>;
//# sourceMappingURL=embedding.queue.d.ts.map