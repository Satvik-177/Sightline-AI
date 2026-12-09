import app from "./app.js"
import { env } from "./config/env.js"
import { connectDB } from "./config/database.js"
import { logger } from "./utils/logger.js";
import { initializeQdrant } from "./services/qdrant.service.js";
import { connectRedis, disconnectRedis } from "./config/redis.js";
import mongoose from "mongoose";

async function startServer():Promise<void>{

    try{
        await connectDB();

        await connectRedis()

        await initializeQdrant();

        const server = app.listen(env.PORT,()=>{
        
            logger.info(`Server running on port ${env.PORT}`)
       })

       let isShuttingDown = false

       async function shutdown(signal:string):Promise<void>{

        if(isShuttingDown){
            return;
        }

        isShuttingDown = true

        logger.info(
            {signal},
            "Graceful shutdown initiated"
        )

        try{

            await new Promise<void>((resolve,reject)=>{
                server.close((error)=>{
                    if(error){
                        reject(error)
                    }
                    else{
                        resolve()
                    }
                })
            })

            await disconnectRedis()

            await mongoose.disconnect()

            logger.info("Application shutdown completed")

            process.exit(0)
        }

        catch(error){

            logger.error({err:error},"Error during graceful shutdown")
            process.exit(1)
        }

       }

       process.on("SIGINT",()=>{
        void shutdown("SIGINT")
       })

       process.on("SIGTERM",()=>{
        void shutdown("SIGTERM")
       })

    }

    catch(error){

        logger.error({err:error},"Server startup failed")
        
        await disconnectRedis().catch((redisError)=>{
            logger.error(
                {err:redisError},
                "Redis cleanup failed during startup"
            )
        })

        await mongoose.disconnect().catch((dbError)=>{
            logger.error(
                {err:dbError},
                "MongoDB cleanup failed during startup "
            )
        })

        process.exit(1)
    }
}

void startServer()