import type { Request, Response } from "express";

import { AppError } from "../utils/AppError.js";
import { sendMessageSchema } from "../validators/message.validator.js";
import { sendChatMessage } from "../services/chat.service.js";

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
