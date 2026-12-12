
import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/database.js";

import {
    connectRedis,
    disconnectRedis
} from "./config/redis.js";

import {
    connectQueueRedis,
    disconnectQueueRedis
} from "./config/queueRedis.js";

import { embeddingQueue } from "./queues/embedding.queue.js";
import { startEmbeddingWorker } from "./workers/embedding.worker.js";

import { initializeQdrant } from "./services/qdrant.service.js";
import { logger } from "./utils/logger.js";

import mongoose from "mongoose";


async function cleanupStep(
    label: string,
    task: () => Promise<unknown>
): Promise<boolean> {

    try {
        await task();
        return true;

    } catch (error) {

        logger.error(
            { err: error },
            `${label} failed during cleanup`
        );

        return false;
    }
}


async function startServer(): Promise<void> {

    let embeddingWorker:
        ReturnType<typeof startEmbeddingWorker> | undefined;

    try {

        // 1. Connect MongoDB
        await connectDB();


        // 2. Connect normal Redis
        await connectRedis();


        // 3. Connect BullMQ Redis
        await connectQueueRedis();


        // 4. Initialize Qdrant
        await initializeQdrant();


        // 5. Wait for embedding queue readiness
        await embeddingQueue.waitUntilReady();


        // 6. Start and wait for embedding worker
        embeddingWorker = startEmbeddingWorker();

        await embeddingWorker.waitUntilReady();


        // 7. Start Express server
        const server = app.listen(env.PORT, () => {

            logger.info(
                `Server running on port ${env.PORT}`
            );

        });


        // Graceful shutdown
        let isShuttingDown = false;

        async function shutdown(signal: string): Promise<void> {

            if (isShuttingDown) {
                return;
            }

            isShuttingDown = true;

            logger.info(
                { signal },
                "Graceful shutdown initiated"
            );

            let shutdownSuccessful = true;


            // 1. Stop accepting new HTTP connections
            const serverClosed = await cleanupStep(
                "HTTP server shutdown",
                () => new Promise<void>((resolve, reject) => {

                    server.close((error) => {

                        if (error) {
                            reject(error);
                        } else {
                            resolve();
                        }

                    });

                })
            );

            if (!serverClosed) {
                shutdownSuccessful = false;
            }


            // 2. Close embedding worker
            if (embeddingWorker) {

                const workerClosed = await cleanupStep(
                    "Embedding worker shutdown",
                    () => embeddingWorker!.close()
                );

                if (!workerClosed) {
                    shutdownSuccessful = false;
                }

            }


            // 3. Close BullMQ queue
            const queueClosed = await cleanupStep(
                "Embedding queue shutdown",
                () => embeddingQueue.close()
            );

            if (!queueClosed) {
                shutdownSuccessful = false;
            }


            // 4. Disconnect BullMQ Redis
            const queueRedisClosed = await cleanupStep(
                "Queue Redis disconnect",
                () => disconnectQueueRedis()
            );

            if (!queueRedisClosed) {
                shutdownSuccessful = false;
            }


            // 5. Disconnect normal Redis
            const redisClosed = await cleanupStep(
                "Redis disconnect",
                () => disconnectRedis()
            );

            if (!redisClosed) {
                shutdownSuccessful = false;
            }


            // 6. Disconnect MongoDB
            const mongoClosed = await cleanupStep(
                "MongoDB disconnect",
                () => mongoose.disconnect()
            );

            if (!mongoClosed) {
                shutdownSuccessful = false;
            }


            if (shutdownSuccessful) {

                logger.info(
                    "Application shutdown completed"
                );

                process.exit(0);

            } else {

                logger.error(
                    "Application shutdown completed with errors"
                );

                process.exit(1);

            }

        }


        process.on("SIGINT", () => {
            void shutdown("SIGINT");
        });

        process.on("SIGTERM", () => {
            void shutdown("SIGTERM");
        });


    } catch (error) {

        logger.error(
            { err: error },
            "Server startup failed"
        );


        if (embeddingWorker) {

            await cleanupStep(
                "Embedding worker cleanup",
                () => embeddingWorker!.close()
            );

        }


        await cleanupStep(
            "Embedding queue cleanup",
            () => embeddingQueue.close()
        );


        await cleanupStep(
            "Queue Redis cleanup",
            () => disconnectQueueRedis()
        );


        await cleanupStep(
            "Redis cleanup",
            () => disconnectRedis()
        );


        await cleanupStep(
            "MongoDB cleanup",
            () => mongoose.disconnect()
        );


        process.exit(1);

    }

}

void startServer();
