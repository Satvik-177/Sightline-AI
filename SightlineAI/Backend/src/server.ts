import app from "./app.js"
import { env } from "./config/env.js"
import { connectDB } from "./config/database.js"
import { logger } from "./utils/logger.js";
import { initializeQdrant } from "./services/qdrant.service.js";

async function startServer():Promise<void>{

    try{
        await connectDB();
        await initializeQdrant();

        app.listen(env.PORT,()=>{
        
            logger.info(`Server running on port ${env.PORT}`)
       })

    }

    catch(error){

        logger.error({err:error},"Server startup failed")
        process.exit(1)
    }
}

startServer()