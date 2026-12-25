
import { Conversation } from "../Models/Conversation.js";
import { Message } from "../Models/Message.js";
import { AppError } from "../utils/AppError.js";
import { Types } from "mongoose";
import { redis } from "../config/redis.js";

export async function saveUserMessage(
    userId: string,
    conversationId: string,
    content: string
) {
    const conversation = await Conversation.findOne({
        _id: conversationId,
        userId,
    });

    if (!conversation) {
        throw new AppError("Conversation not found", 404);
    }

    const message = await Message.create({
        conversationId,
        role: "user",
        content,
    });

    await Conversation.updateOne(
        { _id: conversationId },
        { $set: { updatedAt: new Date() } }
    );

    return message;
}

export async function prepareMessageEdit(
    userId: string,
    conversationId: string,
    messageId: string
) {
    if (
        !Types.ObjectId.isValid(conversationId) ||
        !Types.ObjectId.isValid(messageId)
    ) {
        throw new AppError("Invalid conversation or message ID", 400);
    }

    const conversation = await Conversation.findOne({
        _id: conversationId,
        userId,
    });

    if (!conversation) {
        throw new AppError("Conversation not found", 404);
    }

    const targetMessage = await Message.findOne({
        _id: messageId,
        conversationId,
        role: "user",
    });

    if (!targetMessage) {
        throw new AppError("User message not found", 404);
    }

    await Message.deleteMany({
        conversationId,
        $or: [
            {
                createdAt: { $gt: targetMessage.createdAt },
            },
            {
                createdAt: targetMessage.createdAt,
                _id: { $gte: targetMessage._id },
            },
        ],
    });

    await Conversation.updateOne(
        { _id: conversationId },
        { $set: { updatedAt: new Date() } }
    );

    try {
        await Promise.all([
            redis.del(`conversations:${userId}`),
            redis.del(`conversation-messages:${userId}:${conversationId}`),
        ]);
    } catch {
        // Cache invalidation failure should not undo the message edit.
    }

    return {
        success: true,
        message: "Message prepared for editing",
    };
}
