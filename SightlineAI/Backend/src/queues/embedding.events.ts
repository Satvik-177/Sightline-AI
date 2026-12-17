import { QueueEvents } from "bullmq";

import { queueRedis } from "../config/queueRedis.js";
import { logger } from "../utils/logger.js";

export function startEmbeddingQueueEvents(): QueueEvents {
    const queueEvents = new QueueEvents("embedding-queue", {
        connection: queueRedis
    });

    queueEvents.on("waiting", ({ jobId }) => {
        logger.info(
            { jobId },
            "Embedding job is waiting"
        );
    });

    queueEvents.on("active", ({ jobId }) => {
        logger.info(
            { jobId },
            "Embedding job became active"
        );
    });

    queueEvents.on("completed", ({ jobId }) => {
        logger.info(
            { jobId },
            "Embedding job completed"
        );
    });

    queueEvents.on("failed", ({ jobId, failedReason }) => {
        logger.error(
            {
                jobId,
                failedReason
            },
            "Embedding job failed"
        );
    });

    queueEvents.on("stalled", ({ jobId }) => {
        logger.warn(
            { jobId },
            "Embedding job stalled"
        );
    });

    queueEvents.on("error", (error) => {
        logger.error(
            { err: error },
            "Embedding queue events error"
        );
    });

    logger.info("Embedding queue event monitoring initialized");

    return queueEvents;
}
