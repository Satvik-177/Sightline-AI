
import { rateLimit } from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";

import { redis } from "../config/redis.js";


function createRedisStore(prefix: string) {
    return new RedisStore({
        prefix,
        sendCommand: (
            command: string,
            ...args: string[]
        ) => redis.call(command, ...args) as Promise<RedisReply>,
    });
}


export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,

    standardHeaders: "draft-8",
    legacyHeaders: false,

    store: createRedisStore("rl:auth:"),

    message: {
        success: false,
        message: "Too many authentication attempts. Please try again later.",
    },
});


export const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,

    standardHeaders: "draft-8",
    legacyHeaders: false,

    store: createRedisStore("rl:api:"),

    message: {
        success: false,
        message: "Too many requests. Please try again later.",
    },
});
