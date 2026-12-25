
import type { Request, Response } from "express";

import {
    createConversation,
    getConversationMessages,
    getUserConversations,
    renameConversation,
    deleteConversation,
} from "../services/conversation.service.js";

import {
    getUserMemories,
    deleteUserMemory,
} from "../services/memory.service.js";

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


// Get the authenticated user's stored memories.
export async function getUserMemoriesController(
    req: Request,
    res: Response
): Promise<void> {
    if (!req.user) {
        throw new AppError("Authentication required", 401);
    }

    const cursor = req.query.cursor;

    if (cursor !== undefined && typeof cursor !== "string") {
        throw new AppError("Invalid memory cursor", 400);
    }

    const limitQuery = req.query.limit;

    let limit = 50;

    if (limitQuery !== undefined) {
        if (typeof limitQuery !== "string") {
            throw new AppError("Invalid memory limit", 400);
        }

        limit = Number(limitQuery);

        if (
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 100
        ) {
            throw new AppError(
                "Memory limit must be between 1 and 100",
                400
            );
        }
    }

    const result = await getUserMemories({
        userId: req.user.id,
        ...(cursor ? { cursor } : {}),
        limit,
    });

    res.status(200).json({
        success: true,
        results: result.memories.length,
        data: result.memories,
        nextCursor: result.nextCursor,
    });
}


// Delete a stored memory without deleting its original conversation message.
export async function deleteUserMemoryController(
    req: Request,
    res: Response
): Promise<void> {
    if (!req.user) {
        throw new AppError("Authentication required", 401);
    }

    const messageId = req.params.messageId;

    if (!messageId || typeof messageId !== "string") {
        throw new AppError("Invalid messageId", 400);
    }

    await deleteUserMemory({
        userId: req.user.id,
        messageId,
    });

    res.status(200).json({
        success: true,
        message: "Memory deleted successfully",
    });
}
