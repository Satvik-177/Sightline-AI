
import { Types } from "mongoose";
import { Conversation } from "../Models/Conversation.js";
import { Message } from "../Models/Message.js";
import { AppError } from "../utils/AppError.js";
import { redis } from "../config/redis.js";
import { logger } from "../utils/logger.js";
import {
    qdrantClient,
    CONVERSATION_COLLECTION,
} from "./qdrant.service.js";
import { deleteMessageImageStrict } from "./message-image.service.js";

function getConversationCacheKey(userId: string): string {
    return `conversations:${userId}`;
}

function getMessageCacheKey(
    userId: string,
    conversationId: string
): string {
    return `conversation-messages:${userId}:${conversationId}`;
}

async function invalidateCaches(
    userId: string,
    conversationIds: string[]
): Promise<void> {
    const keys = [
        getConversationCacheKey(userId),
        ...conversationIds.map((conversationId) =>
            getMessageCacheKey(userId, conversationId)
        ),
    ];

    try {
        await redis.del(...keys);
    } catch (error) {
        logger.error(
            { err: error, userId, conversationIds },
            "Conversation cleanup cache invalidation failed"
        );
    }
}

async function deleteAttachedImages(
    messages: Array<{
        attachment?: {
            fileId?: Types.ObjectId;
        };
    }>,
    userId: string
): Promise<void> {
    const fileIds = messages
        .map((message) => message.attachment?.fileId)
        .filter((fileId): fileId is Types.ObjectId => Boolean(fileId));

    const results = await Promise.allSettled(
        fileIds.map((fileId) =>
            deleteMessageImageStrict(fileId)
        )
    );

    const failures = results.filter(
        (result) => result.status === "rejected"
    );

    if (failures.length > 0) {
        logger.error(
            {
                userId,
                failedImageDeletes: failures.length,
            },
            "One or more conversation images could not be deleted"
        );

        throw new AppError(
            "Unable to delete all attached images. Please retry.",
            500
        );
    }
}

async function deleteConversationMemories(
    userId: string,
    conversationId?: string
): Promise<void> {
    const must = [
        {
            key: "userId",
            match: { value: userId },
        },
    ];

    if (conversationId) {
        must.push({
            key: "conversationId",
            match: { value: conversationId },
        });
    }

    try {
        await qdrantClient.delete(
            CONVERSATION_COLLECTION,
            {
                filter: { must },
            }
        );
    } catch (error) {
        logger.error(
            { err: error, userId, conversationId },
            "Qdrant conversation memory cleanup failed"
        );

        throw new AppError(
            "Unable to clean up conversation memories. Please retry.",
            500
        );
    }
}

/**
 * Removes all messages and their attached images from one conversation.
 * The conversation document and its title are intentionally preserved.
 */
export async function clearConversationMessages(
    userId: string,
    conversationId: string
): Promise<{ deletedMessages: number }> {
    const conversation = await Conversation.findOne({
        _id: conversationId,
        userId,
    }).select("_id").lean();

    if (!conversation) {
        throw new AppError("Conversation not found", 404);
    }

    const messages = await Message.find({
        conversationId,
    })
        .select("attachment.fileId")
        .lean();

    try {
        await deleteConversationMemories(userId, conversationId);
        await deleteAttachedImages(messages, userId);

        const deleteResult = await Message.deleteMany({
            conversationId,
        });

        await Conversation.updateOne(
            {
                _id: conversationId,
                userId,
            },
            {
                $set: {
                    updatedAt: new Date(),
                },
            }
        );

        return {
            deletedMessages: deleteResult.deletedCount,
        };
    } finally {
        await invalidateCaches(userId, [conversationId]);
    }
}

/**
 * Permanently removes every conversation belonging to the user,
 * along with messages, attached GridFS images, and Qdrant memories.
 */
export async function clearUserConversationHistory(
    userId: string
): Promise<{
    deletedConversations: number;
    deletedMessages: number;
}> {
    const conversations = await Conversation.find({
        userId,
    })
        .select("_id")
        .lean();

    const conversationIds = conversations.map(
        (conversation) => conversation._id.toString()
    );

    const messages = conversationIds.length > 0
        ? await Message.find({
            conversationId: {
                $in: conversations.map((conversation) => conversation._id),
            },
        })
            .select("attachment.fileId")
            .lean()
        : [];

    try {
        await deleteConversationMemories(userId);
        await deleteAttachedImages(messages, userId);

        const messageDeleteResult = conversationIds.length > 0
            ? await Message.deleteMany({
                conversationId: {
                    $in: conversations.map((conversation) => conversation._id),
                },
            })
            : { deletedCount: 0 };

        const conversationDeleteResult = await Conversation.deleteMany({
            userId,
        });

        return {
            deletedConversations: conversationDeleteResult.deletedCount,
            deletedMessages: messageDeleteResult.deletedCount,
        };
    } finally {
        await invalidateCaches(userId, conversationIds);
    }
}
