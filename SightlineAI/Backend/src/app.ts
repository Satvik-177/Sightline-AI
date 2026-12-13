
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { randomUUID } from "node:crypto";

import { logger } from "./utils/logger.js";
import { pinoHttp } from "pino-http";
import { errorHandler } from "./middleware/errorHandler.js";
import { AppError } from "./utils/AppError.js";

import authRoute from "./routes/auth.routes.js";
import router from "./routes/admin.routes.js";
import { apiLimiter } from "./middleware/rateLimit.middleware.js";
import routes from "./routes/conversation.routes.js";

const app = express();

app.set("trust proxy", 1);

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.use(
    pinoHttp({
        logger,

        genReqId: (_req, res) => {
            const requestId = randomUUID();

            res.setHeader("X-Request-ID", requestId);

            return requestId;
        },
    })
);

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "SightLine AI backend is running",
    });
});

app.get("/api/test-error", (req, res, next) => {
    next(new AppError("This is a test error", 404));
});

app.use("/api", apiLimiter);

app.use("/api/auth", authRoute);
app.use("/api/admin", router);
app.use("/api/conversations", routes);

app.use(errorHandler);

export default app;
