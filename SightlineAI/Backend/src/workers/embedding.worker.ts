
import { Worker, type Job } from "bullmq";
import { queueRedis } from "../config/queueRedis.js";
import { storeMessageEmbedding } from "../services/memory.service.js";
import type { EmbeddingJobData } from "../queues/embedding.queue.js";
import { logger } from "../utils/logger.js";


export function startEmbeddingWorker(): Worker<EmbeddingJobData> {

    const worker = new Worker<EmbeddingJobData>(
        "embedding-queue",

        async (job: Job<EmbeddingJobData>) => {

            logger.info(
                {
                    jobId: job.id,
                    messageId: job.data.messageId,
                    requestId: job.data.requestId
                },
                "Processing embedding job"
            );

            await storeMessageEmbedding({
                userId: job.data.userId,
                conversationId: job.data.conversationId,
                messageId: job.data.messageId,
                role: job.data.role,
                content: job.data.content,
                createdAt: new Date(job.data.createdAt)
            });

            logger.info(
                {
                    jobId: job.id,
                    messageId: job.data.messageId,
                    requestId: job.data.requestId
                },
                "Message embedding stored successfully"
            );
        },

        {
            connection: queueRedis,
            concurrency: 5
        }
    );


    worker.on("completed", (job) => {

        logger.info(
            {
                jobId: job.id,
                messageId: job.data.messageId,
                requestId: job.data.requestId
            },
            "Embedding job completed"
        );

    });


    worker.on("failed", (job, error) => {

        logger.error(
            {
                jobId: job?.id,
                messageId: job?.data.messageId,
                requestId: job?.data.requestId,
                err: error
            },
            "Embedding job failed"
        );

    });


    worker.on("error", (error) => {

        logger.error(
            { err: error },
            "Embedding worker error"
        );

    });


    logger.info("Embedding worker started");

    return worker;
}
