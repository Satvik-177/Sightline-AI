
import type { Request, Response } from "express";
import { AppError } from "../utils/AppError.js";
import {
    clearConversationMessages,
    clearUserConversationHistory,
} from "../services/conversation-maintenance.service.js";

function getRouteParam(
    value: string | string[] | undefined,
    paramName: string
): string {
    const resolvedValue = Array.isArray(value)
        ? value[0]
        : value;

    if (!resolvedValue) {
        throw new AppError(`${paramName} is required`, 400);
    }

    return resolvedValue;
}

export async function clearConversationMessagesController(
    req: Request,
    res: Response
): Promise<void> {
    const currentUser = req.user;

    if (!currentUser) {
        throw new AppError("Unauthorized", 401);
    }

    const conversationId = getRouteParam(
        req.params.conversationId,
        "conversationId"
    );

    const result = await clearConversationMessages(
        currentUser.id,
        conversationId
    );

    res.status(200).json({
        success: true,
        message: "Conversation messages cleared successfully",
        data: result,
    });
}

export async function clearUserConversationHistoryController(
    req: Request,
    res: Response
): Promise<void> {
    const currentUser = req.user;

    if (!currentUser) {
        throw new AppError("Unauthorized", 401);
    }

    const result = await clearUserConversationHistory(
        currentUser.id
    );

    res.status(200).json({
        success: true,
        message: "All conversation history cleared successfully",
        data: result,
    });
}
