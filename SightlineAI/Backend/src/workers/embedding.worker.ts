
import { Worker, type Job } from "bullmq";

import { queueRedis } from "../config/queueRedis.js";
import { storeMessageEmbedding } from "../services/memory.service.js";
import type { EmbeddingJobData } from "../queues/embedding.queue.js";
import { logger } from "../utils/logger.js";

const SLOW_JOB_THRESHOLD_MS = 5000;

let embeddingWorker: Worker<EmbeddingJobData> | undefined;

export function isEmbeddingWorkerRunning(): boolean {
    return embeddingWorker?.isRunning() ?? false;
}

export function startEmbeddingWorker(): Worker<EmbeddingJobData> {

    const worker = new Worker<EmbeddingJobData>(
        "embedding-queue",

        async (job: Job<EmbeddingJobData>) => {

            const processingStartedAt = Date.now();

            const queueWaitMs = job.processedOn
                ? job.processedOn - job.timestamp
                : processingStartedAt - job.timestamp;

            logger.info(
                {
                    jobId: job.id,
                    messageId: job.data.messageId,
                    requestId: job.data.requestId,
                    queueWaitMs
                },
                "Embedding job processing started"
            );

            try {

                await storeMessageEmbedding({
                    userId: job.data.userId,
                    conversationId: job.data.conversationId,
                    messageId: job.data.messageId,
                    role: job.data.role,
                    content: job.data.content,
                    createdAt: new Date(job.data.createdAt)
                });

                const processingDurationMs =
                    Date.now() - processingStartedAt;

                const logData = {
                    jobId: job.id,
                    messageId: job.data.messageId,
                    requestId: job.data.requestId,
                    queueWaitMs,
                    processingDurationMs
                };

                if (processingDurationMs > SLOW_JOB_THRESHOLD_MS) {

                    logger.warn(
                        logData,
                        "Slow embedding job detected"
                    );

                }

                logger.info(
                    logData,
                    "Message embedding stored successfully"
                );

            } catch (error) {

                const processingDurationMs =
                    Date.now() - processingStartedAt;

                logger.error(
                    {
                        jobId: job.id,
                        messageId: job.data.messageId,
                        requestId: job.data.requestId,
                        queueWaitMs,
                        processingDurationMs,
                        err: error
                    },
                    "Embedding job processing failed"
                );

                throw error;
            }
        },

        {
            connection: queueRedis,
            concurrency: 5
        }
    );

    embeddingWorker = worker;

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
