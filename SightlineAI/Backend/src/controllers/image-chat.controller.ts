
import type { Request, Response } from "express";
import { AppError } from "../utils/AppError.js";
import { sendMessageSchema } from "../validators/message.validator.js";
import { sendImageChatMessage } from "../services/image-chat.service.js";
import { getMessageImageStream } from "../services/message-image.service.js";
import { Conversation } from "../Models/Conversation.js";
import { Message } from "../Models/Message.js";

export async function sendImageChatMessageController(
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

    const parsedBody = sendMessageSchema.safeParse({
        content: req.body.question,
    });

    if (!parsedBody.success) {
        throw new AppError("Invalid message data", 400);
    }

    if (!req.file) {
        throw new AppError("Image upload is required", 400);
    }

    const requestId = String(req.id);

    const result = await sendImageChatMessage(
        currentUser.id,
        conversationId,
        parsedBody.data.content,
        req.file.buffer,
        req.file.mimetype,
        requestId,
        req.file.originalname || "uploaded-image"
    );

    res.status(200).json(result);
}

export async function getMessageImageController(
    req: Request,
    res: Response
): Promise<void> {
    const currentUser = req.user;

    if (!currentUser) {
        throw new AppError("Authentication required", 401);
    }

    const { conversationId, messageId } = req.params;

    if (
        typeof conversationId !== "string" ||
        typeof messageId !== "string"
    ) {
        throw new AppError(
            "Invalid conversation or message ID",
            400
        );
    }

    const conversation = await Conversation.findOne({
        _id: conversationId,
        userId: currentUser.id,
    })
        .select("_id")
        .lean();

    if (!conversation) {
        throw new AppError("Conversation not found", 404);
    }

    const message = await Message.findOne({
        _id: messageId,
        conversationId,
        role: "user",
    })
        .select("attachment")
        .lean();

    if (!message?.attachment) {
        throw new AppError("Image attachment not found", 404);
    }

    const { stream, size } = await getMessageImageStream(
        message.attachment.fileId
    );

    res.setHeader(
        "Content-Type",
        message.attachment.mimeType
    );

    res.setHeader("Content-Length", size);

    res.setHeader(
        "Content-Disposition",
        `inline; filename="${encodeURIComponent(message.attachment.filename)}"`
    );

    res.setHeader(
        "Cache-Control",
        "private, max-age=3600"
    );

    stream.on("error", () => {
        if (!res.headersSent) {
            res.status(500).end();
        } else {
            res.destroy();
        }
    });

    stream.pipe(res);
}
