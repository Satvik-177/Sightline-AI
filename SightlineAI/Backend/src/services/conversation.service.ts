
import { Conversation } from "../Models/Conversation.js";
import { Message } from "../Models/Message.js";
import { AppError } from "../utils/AppError.js";
import { redis } from "../config/redis.js";
import { logger } from "../utils/logger.js";


const CONVERSATION_CACHE_TTL = 30;
const MESSAGE_CACHE_TTL = 30;


function getConversationCacheKey(userId: string): string {
    return `conversations:${userId}`;
}

function getMessageCacheKey(
    userId: string,
    conversationId: string
): string {
    return `conversation-messages:${userId}:${conversationId}`;
}


async function invalidateConversationCache(userId: string): Promise<void> {
    try {
        await redis.del(getConversationCacheKey(userId));
    } catch (error) {
        logger.error(
            { err: error, userId },
            "Conversation cache invalidation failed"
        );
    }
}


export async function createConversation(userId: string) {

    const conversation = await Conversation.create({
        userId,
        title: "New Conversation"
    });

    await invalidateConversationCache(userId);

    return conversation;
}


export async function getUserConversations(userId: string) {

    const cacheKey = getConversationCacheKey(userId);

    try {

        const cachedConversations = await redis.get(cacheKey);

        if (cachedConversations) {

            logger.debug({ userId }, "Conversation list cache hit");

            return JSON.parse(cachedConversations);
        }

    } catch (error) {

        logger.error(
            { err: error, userId },
            "Conversation cache read failed"
        );
    }


    const conversations = await Conversation.find({ userId })
        .sort({ updatedAt: -1 })
        .lean();


    try {

        await redis.set(
            cacheKey,
            JSON.stringify(conversations),
            "EX",
            CONVERSATION_CACHE_TTL
        );

        logger.debug({ userId }, "Conversation list cached");

    } catch (error) {

        logger.error(
            { err: error, userId },
            "Conversation cache write failed"
        );
    }


    return conversations;
}


export async function getConversationMessages(
    userId: string,
    conversationId: string
) {

    // Always verify ownership before accessing cached data.
    const conversation = await Conversation.findOne({
        _id: conversationId,
        userId
    }).select("_id").lean();


    if (!conversation) {
        throw new AppError("Conversation not found", 404);
    }


    const cacheKey = getMessageCacheKey(userId, conversationId);


    try {

        const cachedMessages = await redis.get(cacheKey);

        if (cachedMessages) {

            logger.debug(
                { userId, conversationId },
                "Conversation messages cache hit"
            );

            return JSON.parse(cachedMessages);
        }

    } catch (error) {

        logger.error(
            { err: error, userId, conversationId },
            "Conversation messages cache read failed"
        );
    }


    const messages = await Message.find({ conversationId })
        .sort({ createdAt: 1 })
        .lean();


    try {

        await redis.set(
            cacheKey,
            JSON.stringify(messages),
            "EX",
            MESSAGE_CACHE_TTL
        );

        logger.debug(
            { userId, conversationId },
            "Conversation messages cached"
        );

    } catch (error) {

        logger.error(
            { err: error, userId, conversationId },
            "Conversation messages cache write failed"
        );
    }


    return messages;
}
