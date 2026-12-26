import type { Request, Response } from "express";

import { AppError } from "../utils/AppError.js";
import { sendMessageSchema } from "../validators/message.validator.js";

import { sendDocumentChatMessage } from "../services/document-chat.service.js";

import { getMessageImageStream } from "../services/message-image.service.js";

import { Conversation } from "../Models/Conversation.js";
import { Message } from "../Models/Message.js";

const ALLOWED_DOCUMENT_TYPES = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export async function sendDocumentChatMessageController(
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
        throw new AppError("Document upload is required", 400);
    }

    const requestId = String(req.id);

    const result = await sendDocumentChatMessage(
        currentUser.id,
        conversationId,
        parsedBody.data.content,
        req.file.buffer,
        req.file.mimetype,
        requestId,
        req.file.originalname || "uploaded-document"
    );

    res.status(200).json(result);
}

export async function getMessageDocumentController(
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

    if (
        !message?.attachment ||
        !ALLOWED_DOCUMENT_TYPES.includes(
            message.attachment.mimeType
        )
    ) {
        throw new AppError("Document attachment not found", 404);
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
        `attachment; filename*=UTF-8''${encodeURIComponent(
            message.attachment.filename
        )}`
    );

    res.setHeader("X-Content-Type-Options", "nosniff");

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