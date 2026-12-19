
import type { Request, Response } from "express";

import { AppError } from "../utils/AppError.js";
import { sendMessageSchema } from "../validators/message.validator.js";
import {
    sendChatMessage,
    streamChatMessage
} from "../services/chat.service.js";

export async function sendChatMessageController(
    req: Request,
    res: Response
): Promise<void> {

    const currentUser = req.user;

    if (!currentUser) {
        throw new AppError("Authentication required", 401);
    }

    const conversationId = req.params.conversationId;

    if (typeof conversationId !== "string") {
        throw new AppError("Invalid conversation ID", 400);
    }

    const parsedBody = sendMessageSchema.safeParse(req.body);

    if (!parsedBody.success) {
        throw new AppError("Invalid message data", 400);
    }

    const content = parsedBody.data.content;
    const requestId = String(req.id);

    const result = await sendChatMessage(
        currentUser.id,
        conversationId,
        content,
        requestId
    );

    res.status(200).json(result);
}

export async function streamChatMessageController(
    req: Request,
    res: Response
): Promise<void> {

    const currentUser = req.user;

    if (!currentUser) {
        throw new AppError("Authentication required", 401);
    }

    const conversationId = req.params.conversationId;

    if (typeof conversationId !== "string") {
        throw new AppError("Invalid conversation ID", 400);
    }

    const parsedBody = sendMessageSchema.safeParse(req.body);

    if (!parsedBody.success) {
        throw new AppError("Invalid message data", 400);
    }

    const content = parsedBody.data.content;

    res.status(200);

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    res.flushHeaders();

    let clientDisconnected = false;

    res.on("close", () => {
        if (!res.writableEnded) {
            clientDisconnected = true;
        }
    });

    try {

        const requestId = String(req.id)

        const responseStream = streamChatMessage(
            currentUser.id,
            conversationId,
            content,
            requestId
        );

        for await (const chunk of responseStream) {

            if (clientDisconnected || res.destroyed) {
                continue;
            }

            const eventData = JSON.stringify({
                content: chunk
            });

            const canContinue = res.write(
                `event: chunk\ndata: ${eventData}\n\n`
            );

            if (!canContinue) {
                await new Promise<void>((resolve) => {
                    const cleanup = () => {
                        res.off("drain", onDrain);
                        res.off("close", onClose);
                    };

                    const onDrain = () => {
                        cleanup();
                        resolve();
                    };

                    const onClose = () => {
                        cleanup();
                        clientDisconnected = true;
                        resolve();
                    };

                    res.once("drain", onDrain);
                    res.once("close", onClose);
                });
            }
        }

        if (!clientDisconnected && !res.destroyed) {

            res.write(
                `event: done\ndata: ${JSON.stringify({
                    success: true
                })}\n\n`
            );

        }

    } catch (error) {

        if (!clientDisconnected && !res.destroyed) {

            res.write(
                `event: error\ndata: ${JSON.stringify({
                    message: "Streaming failed"
                })}\n\n`
            );

        }

    } finally {

        if (!clientDisconnected && !res.destroyed && !res.writableEnded) {
            res.end();
        }

    }
}
