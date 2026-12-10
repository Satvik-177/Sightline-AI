
import { Queue } from "bullmq";

import { queueRedis } from "../config/queueRedis.js";


export interface EmbeddingJobData {
    userId: string;
    conversationId: string;
    messageId: string;
    role: "user" | "assistant";
    content: string;
    createdAt: string;
}


export const embeddingQueue = new Queue<EmbeddingJobData>(
    "embedding-queue",
    {
        connection: queueRedis,

        defaultJobOptions: {
            attempts: 3,

            backoff: {
                type: "exponential",
                delay: 1000
            },

            removeOnComplete: {
                age: 3600,
                count: 1000
            },

            removeOnFail: {
                age: 24 * 3600
            }
        }
    }
);


export async function addEmbeddingJob(
    data: EmbeddingJobData
): Promise<void> {

    await embeddingQueue.add(
        "generate-embedding",
        data,
        {
            jobId: `embedding-${data.messageId}`
        }
    );

}
