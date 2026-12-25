import type { Request, Response } from "express";

import { AppError } from "../utils/AppError.js";
import { sendMessageSchema } from "../validators/message.validator.js";

import {
    sendChatMessage,
    streamChatMessage,
    streamRegenerateChatMessage
} from "../services/chat.service.js";

import { prepareMessageEdit } from "../services/message.service.js";


export async function prepareMessageEditController(
    req: Request,
    res: Response
): Promise<void> {
    const currentUser = req.user;

    if (!currentUser) {
        throw new AppError("Authentication required", 401);
    }

    const conversationId = req.params.conversationId;
    const messageId = req.params.messageId;

    if (
        typeof conversationId !== "string" ||
        typeof messageId !== "string"
    ) {
        throw new AppError("Invalid conversation or message ID", 400);
    }

    const result = await prepareMessageEdit(
        currentUser.id,
        conversationId,
        messageId
    );

    res.status(200).json(result);
}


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


// Shared SSE response handler for normal streaming and regeneration.
async function handleStreamingResponse(
    req: Request,
    res: Response,
    createStream: (signal: AbortSignal) => AsyncGenerator<string>
): Promise<void> {
    const abortController = new AbortController();

    let clientDisconnected = false;

    const handleClientDisconnect = () => {
        if (!abortController.signal.aborted) {
            clientDisconnected = true;
            abortController.abort();
        }
    };

    const handleResponseClose = () => {
        if (!res.writableEnded) {
            handleClientDisconnect();
        }
    };

    req.on("aborted", handleClientDisconnect);
    res.on("close", handleResponseClose);

    res.status(200);

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    res.flushHeaders();

    try {
        // The same abort signal is passed to the service and monitored
        // by this controller for client disconnects.
        const responseStream = createStream(abortController.signal);

        for await (const chunk of responseStream) {
            if (
                clientDisconnected ||
                abortController.signal.aborted ||
                res.destroyed
            ) {
                break;
            }

            const eventData = JSON.stringify({
                content: chunk
            });

            const canContinue = res.write(
                `event: chunk\ndata: ${eventData}\n\n`
            );

            if (!canContinue) {
                if (
                    clientDisconnected ||
                    abortController.signal.aborted ||
                    res.destroyed
                ) {
                    break;
                }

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
                        handleClientDisconnect();
                        resolve();
                    };

                    res.once("drain", onDrain);
                    res.once("close", onClose);
                });
            }
        }

        if (
            !clientDisconnected &&
            !abortController.signal.aborted &&
            !res.destroyed
        ) {
            res.write(
                `event: done\ndata: ${JSON.stringify({
                    success: true
                })}\n\n`
            );
        }
    } catch (error) {
        if (
            !clientDisconnected &&
            !abortController.signal.aborted &&
            !res.destroyed
        ) {
            res.write(
                `event: error\ndata: ${JSON.stringify({
                    message: "Streaming failed"
                })}\n\n`
            );
        }
    } finally {
        req.off("aborted", handleClientDisconnect);
        res.off("close", handleResponseClose);

        if (
            !clientDisconnected &&
            !abortController.signal.aborted &&
            !res.destroyed &&
            !res.writableEnded
        ) {
            res.end();
        }
    }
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
    const requestId = String(req.id);

    await handleStreamingResponse(
        req,
        res,
        (signal) =>
            streamChatMessage(
                currentUser.id,
                conversationId,
                content,
                requestId,
                signal
            )
    );
}


export async function streamRegenerateChatMessageController(
    req: Request,
    res: Response
): Promise<void> {
    const currentUser = req.user;

    if (!currentUser) {
        throw new AppError("Authentication required", 401);
    }

    const conversationId = req.params.conversationId;
    const messageId = req.params.messageId;

    if (
        typeof conversationId !== "string" ||
        typeof messageId !== "string"
    ) {
        throw new AppError("Invalid conversation or message ID", 400);
    }

    const requestId = String(req.id);

    await handleStreamingResponse(
        req,
        res,
        (signal) =>
            streamRegenerateChatMessage(
                currentUser.id,
                conversationId,
                messageId,
                requestId,
                signal
            )
    );
}