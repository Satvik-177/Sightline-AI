import type { Request, Response } from "express";

import {
    createConversation,
    getConversationMessages,
    getUserConversations,
    renameConversation,
    deleteConversation,
} from "../services/conversation.service.js";

import { AppError } from "../utils/AppError.js";

export async function createConversationController(
    req: Request,
    res: Response
): Promise<void> {
    if (!req.user) {
        throw new AppError("Authentication required", 401);
    }

    const conversation = await createConversation(req.user.id);

    res.status(201).json({
        success: true,
        data: conversation,
    });
}

export async function getUserConversationsController(
    req: Request,
    res: Response
): Promise<void> {
    if (!req.user) {
        throw new AppError("Authentication required", 401);
    }

    const conversations = await getUserConversations(req.user.id);

    res.status(200).json({
        success: true,
        results: conversations.length,
        data: conversations,
    });
}

export async function getConversationMessageController(
    req: Request,
    res: Response
): Promise<void> {
    if (!req.user) {
        throw new AppError("Authentication required", 401);
    }

    const conversationId = req.params.conversationId;

    if (!conversationId || typeof conversationId !== "string") {
        throw new AppError("Invalid conversationId", 400);
    }

    const messages = await getConversationMessages(
        req.user.id,
        conversationId
    );

    res.status(200).json({
        success: true,
        results: messages.length,
        data: messages,
    });
}

// Rename a conversation.
export async function renameConversationController(
    req: Request,
    res: Response
): Promise<void> {
    if (!req.user) {
        throw new AppError("Authentication required", 401);
    }

    const conversationId = req.params.conversationId;
    const title = req.body?.title;

    if (!conversationId || typeof conversationId !== "string") {
        throw new AppError("Invalid conversationId", 400);
    }

    if (
        typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 120
    ) {
        throw new AppError(
            "Title must contain between 1 and 120 characters",
            400
        );
    }

    const conversation = await renameConversation(
        req.user.id,
        conversationId,
        title.trim()
    );

    res.status(200).json({
        success: true,
        data: conversation,
    });
}

// Delete a conversation.
export async function deleteConversationController(
    req: Request,
    res: Response
): Promise<void> {
    if (!req.user) {
        throw new AppError("Authentication required", 401);
    }

    const conversationId = req.params.conversationId;

    if (!conversationId || typeof conversationId !== "string") {
        throw new AppError("Invalid conversationId", 400);
    }

    await deleteConversation(req.user.id, conversationId);

    res.status(200).json({
        success: true,
        message: "Conversation deleted successfully",
    });
}