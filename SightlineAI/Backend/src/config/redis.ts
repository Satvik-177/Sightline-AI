import { env } from "./env.js";
import { Redis } from "ioredis";
import * as ioredis from "ioredis";
import { logger } from "../utils/logger.js";

const RedisClient = (
    (ioredis as unknown as { default?: typeof Redis }).default ?? Redis
) as typeof Redis;

export const redis = new RedisClient(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 3,
    retryStrategy(times: number) {
        const delay = Math.min(times * 500, 5000);
        return delay;
    },
    enableReadyCheck: true
});

redis.on("connect", () => {
    logger.info("Redis connection established");
});

redis.on("ready", () => {
    logger.info("Redis is ready to accept commands");
});

redis.on("error", (error) => {
    logger.error(
        { err: error },
        "Redis connection error"
    );
});

redis.on("close", () => {
    logger.warn("Redis connection closed");
});

redis.on("reconnecting", (delay: number) => {
    logger.warn(
        { delay },
        "Redis reconnecting"
    );
});

export async function connectRedis(): Promise<void> {
    if (redis.status === "ready") {
        return;
    }

    if (redis.status === "wait") {
        await redis.connect();
    }

    const status: string = redis.status;

    if (status !== "ready") {
        throw new Error(
            `Redis connection failed. Current status: ${redis.status}`
        );
    }
}

export async function disconnectRedis(): Promise<void> {
    if (redis.status !== "end") {
        await redis.quit();
    }
}