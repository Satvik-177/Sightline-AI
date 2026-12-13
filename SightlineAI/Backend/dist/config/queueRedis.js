import { Redis } from "ioredis";
import * as ioredis from "ioredis";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";
const RedisClient = (ioredis.default ?? Redis);
export const queueRedis = new RedisClient(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    retryStrategy(times) {
        return Math.min(times * 500, 5000);
    }
});
queueRedis.on("connect", () => {
    logger.info("BullMQ redis connection established");
});
queueRedis.on("ready", () => {
    logger.info("BullMQ redis is ready");
});
queueRedis.on("error", (error) => {
    logger.error({ err: error }, "BullMQ redis connection error");
});
queueRedis.on("reconnecting", (delay) => {
    logger.warn({ delay }, "BullMQ redis reconnecting");
});
export async function connectQueueRedis() {
    if (queueRedis.status === "ready") {
        return;
    }
    if (queueRedis.status === "wait") {
        await queueRedis.connect();
    }
    const currentStatus = queueRedis.status;
    if (currentStatus !== "ready") {
        throw new Error(`BullMQ Redis connection failed. Status: ${queueRedis.status}`);
    }
}
export async function disconnectQueueRedis() {
    if (queueRedis.status !== "end") {
        await queueRedis.quit();
    }
}
//# sourceMappingURL=queueRedis.js.map