import { Redis } from "ioredis";
import * as ioredis from "ioredis";

import { env } from "./env.js";
import { logger } from "../utils/logger.js";


const RedisClient = (
    (ioredis as unknown as { default?: typeof Redis }).default ?? Redis
) as typeof Redis;

export const queueRedis = new RedisClient(env.REDIS_URL,{

    lazyConnect:true,

    maxRetriesPerRequest:null,

    enableReadyCheck:true,

    retryStrategy(times:number){
        return Math.min(times*500,5000)
    }

})

queueRedis.on("connect",()=>{
    logger.info("BullMQ redis connection established")
})

queueRedis.on("ready",()=>{
    logger.info("BullMQ redis is ready")
})

queueRedis.on("error",(error:Error)=>{
    logger.error(
        {err:error},
        "BullMQ redis connection error"
    )
})

queueRedis.on("reconnecting",(delay:number)=>{
    logger.warn(
    {delay},
    "BullMQ redis reconnecting"
    )
})

export async function connectQueueRedis():Promise<void>{

    if(queueRedis.status === "ready"){
        return;
    }

    if(queueRedis.status === "wait"){
        await queueRedis.connect()
    }

    const currentStatus: string = queueRedis.status;

    if (currentStatus !== "ready") {
        throw new Error(
            `BullMQ Redis connection failed. Status: ${queueRedis.status}`
        );
    }
}

export async function disconnectQueueRedis(): Promise<void> {

    if (queueRedis.status !== "end") {
        await queueRedis.quit();
    }
}
