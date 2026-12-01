import type { Request, Response } from "express";
import { AppError } from "../utils/AppError.js";
import { sendChatMessage } from "../services/chat.service.js";
import { sendMessageSchema } from "../validators/message.validator.js";

export async function sendChatMessageController(
    req: Request,
    res: Response
): Promise<void> {

    const currentUser = req.user;

    if (!currentUser) {
        throw new AppError("Authentication required", 401);
    }

    const conversationId = req.params.conversationId;

    if (!conversationId || typeof conversationId !== "string") {
        throw new AppError("Invalid conversationId", 400);
    }

    const parsedBody = sendMessageSchema.safeParse(req.body);

    if (parsedBody.success === false) {
        throw new AppError("Invalid message content", 400);
    }

    const result = await sendChatMessage(
        currentUser.id,
        conversationId,
        parsedBody.data.content
    );

    res.status(200).json({
        success: true,
        data: result
    });
}