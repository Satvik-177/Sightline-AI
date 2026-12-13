import { Queue } from "bullmq";
import { queueRedis } from "../config/queueRedis.js";
export const embeddingQueue = new Queue("embedding-queue", {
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
});
export async function addEmbeddingJob(data) {
    await embeddingQueue.add("generate-embedding", data, {
        jobId: `embedding-${data.messageId}`
    });
}
//# sourceMappingURL=embedding.queue.js.map