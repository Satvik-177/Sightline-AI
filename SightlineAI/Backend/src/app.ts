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

const SLOW_REQUEST_THRESHOLD_MS = 1000;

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

        customLogLevel: (_req, res, error) => {
            if (error || res.statusCode >= 500) {
                return "error";
            }

            if (res.statusCode >= 400) {
                return "warn";
            }

            return "info";
        },

        customSuccessMessage: (req, res) => {
            return `${req.method} ${req.url} completed with status ${res.statusCode}`;
        },

        customErrorMessage: (req, res, error) => {
            return `${req.method} ${req.url} failed with status ${res.statusCode}: ${error.message}`;
        },

        customProps: (req, res) => {
            const responseTime = res.getHeader("X-Response-Time");

            return {
                requestId: req.id,
                method: req.method,
                route: req.route?.path ?? req.url,
                responseTime: responseTime ?? undefined,
                slowRequest:
                    typeof responseTime === "number" &&
                    responseTime > SLOW_REQUEST_THRESHOLD_MS
            };
        },

        autoLogging: true,

        quietReqLogger: false,
    })
);

app.use((req, res, next) => {
    const startTime = process.hrtime.bigint();

    res.on("finish", () => {
        const durationMs =
            Number(process.hrtime.bigint() - startTime) / 1_000_000;

        res.setHeader("X-Response-Time", `${durationMs.toFixed(2)}ms`);

        if (durationMs > SLOW_REQUEST_THRESHOLD_MS) {
            logger.warn(
                {
                    requestId: req.id,
                    method: req.method,
                    url: req.originalUrl,
                    statusCode: res.statusCode,
                    durationMs: Number(durationMs.toFixed(2))
                },
                "Slow API request detected"
            );
        }
    });

    next();
});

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
