
import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/database.js";

import {
    initializeMcpService,
    closeMcpAdapter
} from "./services/mcp.service.js";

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
import { startEmbeddingQueueEvents } from "./queues/embedding.events.js";

import { initializeQdrant } from "./services/qdrant.service.js";
import { logger } from "./utils/logger.js";

import mongoose from "mongoose";


const SHUTDOWN_TIMEOUT_MS = 60_000;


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

    let embeddingQueueEvents:
        ReturnType<typeof startEmbeddingQueueEvents> | undefined;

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


        // 6. Start and wait for embedding queue event monitoring
        embeddingQueueEvents = startEmbeddingQueueEvents();

        await embeddingQueueEvents.waitUntilReady();


        // 7. Start and wait for embedding worker
        embeddingWorker = startEmbeddingWorker();

        await embeddingWorker.waitUntilReady();


        // 8. Initialize MCP in the background
        // MCP failure will not prevent the backend from starting.
        void initializeMcpService();


        // 9. Start Express server
        const server = app.listen(env.PORT, () => {

            logger.info(
                { port: env.PORT },
                "Server started successfully"
            );

        });


        let isShuttingDown = false;


        async function shutdown(signal: string): Promise<void> {

            // Prevent duplicate shutdown execution
            if (isShuttingDown) {
                logger.warn(
                    { signal },
                    "Shutdown already in progress"
                );
                return;
            }

            isShuttingDown = true;


            logger.info(
                { signal },
                "Graceful shutdown initiated"
            );


            // Force process termination if graceful shutdown hangs
            const forceShutdownTimer = setTimeout(() => {

                logger.fatal(
                    "Graceful shutdown timed out. Forcing process exit."
                );

                process.exit(1);

            }, SHUTDOWN_TIMEOUT_MS);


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

                    // Close idle keep-alive connections
                    server.closeIdleConnections();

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


            // 3. Close embedding queue event monitoring
            if (embeddingQueueEvents) {

                const eventsClosed = await cleanupStep(
                    "Embedding QueueEvents shutdown",
                    () => embeddingQueueEvents!.close()
                );

                if (!eventsClosed) {
                    shutdownSuccessful = false;
                }

            }


            // 4. Close BullMQ queue
            const queueClosed = await cleanupStep(
                "Embedding queue shutdown",
                () => embeddingQueue.close()
            );

            if (!queueClosed) {
                shutdownSuccessful = false;
            }


            // 5. Close MCP adapter
            const mcpClosed = await cleanupStep(
                "MCP adapter shutdown",
                () => closeMcpAdapter()
            );

            if (!mcpClosed) {
                shutdownSuccessful = false;
            }


            // 6. Disconnect BullMQ Redis
            const queueRedisClosed = await cleanupStep(
                "Queue Redis disconnect",
                () => disconnectQueueRedis()
            );

            if (!queueRedisClosed) {
                shutdownSuccessful = false;
            }


            // 7. Disconnect normal Redis
            const redisClosed = await cleanupStep(
                "Redis disconnect",
                () => disconnectRedis()
            );

            if (!redisClosed) {
                shutdownSuccessful = false;
            }


            // 8. Disconnect MongoDB
            const mongoClosed = await cleanupStep(
                "MongoDB disconnect",
                () => mongoose.disconnect()
            );

            if (!mongoClosed) {
                shutdownSuccessful = false;
            }


            clearTimeout(forceShutdownTimer);


            if (shutdownSuccessful) {

                logger.info(
                    "Application shutdown completed successfully"
                );

                process.exit(0);

            } else {

                logger.error(
                    "Application shutdown completed with errors"
                );

                process.exit(1);

            }

        }


        // Handle terminal shutdown
        process.on("SIGINT", () => {
            void shutdown("SIGINT");
        });


        // Handle Docker/container termination
        process.on("SIGTERM", () => {
            void shutdown("SIGTERM");
        });


    } catch (error) {

        logger.fatal(
            { err: error },
            "Server startup failed"
        );


        // Cleanup partially initialized resources
        if (embeddingWorker) {

            await cleanupStep(
                "Embedding worker cleanup",
                () => embeddingWorker!.close()
            );

        }


        // Cleanup partially initialized queue event monitoring
        if (embeddingQueueEvents) {

            await cleanupStep(
                "Embedding QueueEvents cleanup",
                () => embeddingQueueEvents!.close()
            );

        }


        await cleanupStep(
            "Embedding queue cleanup",
            () => embeddingQueue.close()
        );


        // Cleanup MCP adapter if it was initialized
        await cleanupStep(
            "MCP adapter cleanup",
            () => closeMcpAdapter()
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
