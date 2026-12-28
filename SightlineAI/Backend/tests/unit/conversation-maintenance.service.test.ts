
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

const {
    conversationFindOneMock,
    conversationFindOneSelectMock,
    conversationFindOneLeanMock,
    conversationFindMock,
    conversationFindSelectMock,
    conversationFindLeanMock,
    conversationUpdateOneMock,
    conversationDeleteManyMock,
    messageFindMock,
    messageFindSelectMock,
    messageFindLeanMock,
    messageDeleteManyMock,
    qdrantDeleteMock,
    deleteMessageImageStrictMock,
    redisDelMock,
    loggerErrorMock,
} = vi.hoisted(() => ({
    conversationFindOneMock: vi.fn(),
    conversationFindOneSelectMock: vi.fn(),
    conversationFindOneLeanMock: vi.fn(),
    conversationFindMock: vi.fn(),
    conversationFindSelectMock: vi.fn(),
    conversationFindLeanMock: vi.fn(),
    conversationUpdateOneMock: vi.fn(),
    conversationDeleteManyMock: vi.fn(),
    messageFindMock: vi.fn(),
    messageFindSelectMock: vi.fn(),
    messageFindLeanMock: vi.fn(),
    messageDeleteManyMock: vi.fn(),
    qdrantDeleteMock: vi.fn(),
    deleteMessageImageStrictMock: vi.fn(),
    redisDelMock: vi.fn(),
    loggerErrorMock: vi.fn(),
}));

vi.mock("../../src/Models/Conversation.js", () => ({
    Conversation: {
        findOne: conversationFindOneMock,
        find: conversationFindMock,
        updateOne: conversationUpdateOneMock,
        deleteMany: conversationDeleteManyMock,
    },
}));

vi.mock("../../src/Models/Message.js", () => ({
    Message: {
        find: messageFindMock,
        deleteMany: messageDeleteManyMock,
    },
}));

vi.mock("../../src/config/redis.js", () => ({
    redis: {
        del: redisDelMock,
    },
}));

vi.mock("../../src/utils/logger.js", () => ({
    logger: {
        error: loggerErrorMock,
    },
}));

vi.mock("../../src/services/qdrant.service.js", () => ({
    qdrantClient: {
        delete: qdrantDeleteMock,
    },
    CONVERSATION_COLLECTION: "sightline_conversations",
}));

vi.mock("../../src/services/message-image.service.js", () => ({
    deleteMessageImageStrict: deleteMessageImageStrictMock,
}));

import {
    clearConversationMessages,
    clearUserConversationHistory,
} from "../../src/services/conversation-maintenance.service.js";

describe("Conversation Maintenance Service", () => {
    const userId = "user-123";
    const conversationId = "conversation-123";

    const conversationObjectId = new Types.ObjectId();
    const secondConversationObjectId = new Types.ObjectId();

    const fileId = new Types.ObjectId();

    beforeEach(() => {
        vi.clearAllMocks();

        conversationFindOneMock.mockReturnValue({
            select: conversationFindOneSelectMock,
        });

        conversationFindOneSelectMock.mockReturnValue({
            lean: conversationFindOneLeanMock,
        });

        conversationFindOneLeanMock.mockResolvedValue({
            _id: conversationId,
        });

        conversationFindMock.mockReturnValue({
            select: conversationFindSelectMock,
        });

        conversationFindSelectMock.mockReturnValue({
            lean: conversationFindLeanMock,
        });

        conversationFindLeanMock.mockResolvedValue([]);

        conversationUpdateOneMock.mockResolvedValue({
            acknowledged: true,
        });

        conversationDeleteManyMock.mockResolvedValue({
            deletedCount: 0,
        });

        messageFindMock.mockReturnValue({
            select: messageFindSelectMock,
        });

        messageFindSelectMock.mockReturnValue({
            lean: messageFindLeanMock,
        });

        messageFindLeanMock.mockResolvedValue([]);

        messageDeleteManyMock.mockResolvedValue({
            deletedCount: 0,
        });

        qdrantDeleteMock.mockResolvedValue(undefined);

        deleteMessageImageStrictMock.mockResolvedValue(undefined);

        redisDelMock.mockResolvedValue(1);
    });

    describe("clearConversationMessages", () => {
        it("should clear messages, attached images and memories while preserving the conversation", async () => {
            messageFindLeanMock.mockResolvedValue([
                {
                    attachment: {
                        fileId,
                    },
                },
            ]);

            messageDeleteManyMock.mockResolvedValue({
                deletedCount: 5,
            });

            const result = await clearConversationMessages(
                userId,
                conversationId
            );

            expect(result).toEqual({
                deletedMessages: 5,
            });

            expect(qdrantDeleteMock).toHaveBeenCalledWith(
                "sightline_conversations",
                {
                    filter: {
                        must: [
                            {
                                key: "userId",
                                match: { value: userId },
                            },
                            {
                                key: "conversationId",
                                match: { value: conversationId },
                            },
                        ],
                    },
                }
            );

            expect(deleteMessageImageStrictMock).toHaveBeenCalledWith(
                fileId
            );

            expect(messageDeleteManyMock).toHaveBeenCalledWith({
                conversationId,
            });

            expect(conversationUpdateOneMock).toHaveBeenCalledWith(
                {
                    _id: conversationId,
                    userId,
                },
                {
                    $set: {
                        updatedAt: expect.any(Date),
                    },
                }
            );

            expect(conversationUpdateOneMock).toHaveBeenCalledTimes(1);

            expect(redisDelMock).toHaveBeenCalledWith(
                `conversations:${userId}`,
                `conversation-messages:${userId}:${conversationId}`
            );
        });

        it("should clear messages when there are no attached images", async () => {
            messageFindLeanMock.mockResolvedValue([
                {},
                {
                    attachment: {},
                },
            ]);

            messageDeleteManyMock.mockResolvedValue({
                deletedCount: 2,
            });

            const result = await clearConversationMessages(
                userId,
                conversationId
            );

            expect(result).toEqual({
                deletedMessages: 2,
            });

            expect(deleteMessageImageStrictMock).not.toHaveBeenCalled();
            expect(messageDeleteManyMock).toHaveBeenCalledTimes(1);
        });

        it("should throw 404 when the conversation does not belong to the user", async () => {
            conversationFindOneLeanMock.mockResolvedValue(null);

            await expect(
                clearConversationMessages(userId, conversationId)
            ).rejects.toMatchObject({
                message: "Conversation not found",
                statusCode: 404,
            });

            expect(qdrantDeleteMock).not.toHaveBeenCalled();
            expect(messageDeleteManyMock).not.toHaveBeenCalled();
            expect(redisDelMock).not.toHaveBeenCalled();
        });

        it("should not delete messages when Qdrant cleanup fails", async () => {
            qdrantDeleteMock.mockRejectedValue(
                new Error("Qdrant unavailable")
            );

            await expect(
                clearConversationMessages(userId, conversationId)
            ).rejects.toMatchObject({
                message: "Unable to clean up conversation memories. Please retry.",
                statusCode: 500,
            });

            expect(messageDeleteManyMock).not.toHaveBeenCalled();
            expect(conversationUpdateOneMock).not.toHaveBeenCalled();

            expect(redisDelMock).toHaveBeenCalledWith(
                `conversations:${userId}`,
                `conversation-messages:${userId}:${conversationId}`
            );
        });

        it("should not delete messages when an attached image cannot be deleted", async () => {
            messageFindLeanMock.mockResolvedValue([
                {
                    attachment: {
                        fileId,
                    },
                },
            ]);

            deleteMessageImageStrictMock.mockRejectedValue(
                new Error("Image deletion failed")
            );

            await expect(
                clearConversationMessages(userId, conversationId)
            ).rejects.toMatchObject({
                message: "Unable to delete all attached images. Please retry.",
                statusCode: 500,
            });

            expect(messageDeleteManyMock).not.toHaveBeenCalled();
            expect(conversationUpdateOneMock).not.toHaveBeenCalled();

            expect(redisDelMock).toHaveBeenCalledWith(
                `conversations:${userId}`,
                `conversation-messages:${userId}:${conversationId}`
            );
        });

        it("should continue cleanup even when Redis cache invalidation fails", async () => {
            redisDelMock.mockRejectedValue(
                new Error("Redis unavailable")
            );

            messageDeleteManyMock.mockResolvedValue({
                deletedCount: 3,
            });

            const result = await clearConversationMessages(
                userId,
                conversationId
            );

            expect(result).toEqual({
                deletedMessages: 3,
            });

            expect(messageDeleteManyMock).toHaveBeenCalledTimes(1);
            expect(loggerErrorMock).toHaveBeenCalled();
        });
    });

    describe("clearUserConversationHistory", () => {
        it("should delete all user conversations, messages, images and memories", async () => {
            conversationFindLeanMock.mockResolvedValue([
                {
                    _id: conversationObjectId,
                },
                {
                    _id: secondConversationObjectId,
                },
            ]);

            messageFindLeanMock.mockResolvedValue([
                {
                    attachment: {
                        fileId,
                    },
                },
            ]);

            messageDeleteManyMock.mockResolvedValue({
                deletedCount: 8,
            });

            conversationDeleteManyMock.mockResolvedValue({
                deletedCount: 2,
            });

            const result = await clearUserConversationHistory(userId);

            expect(result).toEqual({
                deletedConversations: 2,
                deletedMessages: 8,
            });

            expect(qdrantDeleteMock).toHaveBeenCalledWith(
                "sightline_conversations",
                {
                    filter: {
                        must: [
                            {
                                key: "userId",
                                match: { value: userId },
                            },
                        ],
                    },
                }
            );

            expect(deleteMessageImageStrictMock).toHaveBeenCalledWith(
                fileId
            );

            expect(messageDeleteManyMock).toHaveBeenCalledWith({
                conversationId: {
                    $in: [
                        conversationObjectId,
                        secondConversationObjectId,
                    ],
                },
            });

            expect(conversationDeleteManyMock).toHaveBeenCalledWith({
                userId,
            });

            expect(redisDelMock).toHaveBeenCalledWith(
                `conversations:${userId}`,
                `conversation-messages:${userId}:${conversationObjectId}`,
                `conversation-messages:${userId}:${secondConversationObjectId}`
            );
        });

        it("should handle users who have no conversations", async () => {
            conversationFindLeanMock.mockResolvedValue([]);

            conversationDeleteManyMock.mockResolvedValue({
                deletedCount: 0,
            });

            const result = await clearUserConversationHistory(userId);

            expect(result).toEqual({
                deletedConversations: 0,
                deletedMessages: 0,
            });

            expect(messageFindMock).not.toHaveBeenCalled();
            expect(messageDeleteManyMock).not.toHaveBeenCalled();

            expect(qdrantDeleteMock).toHaveBeenCalledWith(
                "sightline_conversations",
                {
                    filter: {
                        must: [
                            {
                                key: "userId",
                                match: { value: userId },
                            },
                        ],
                    },
                }
            );

            expect(conversationDeleteManyMock).toHaveBeenCalledWith({
                userId,
            });

            expect(redisDelMock).toHaveBeenCalledWith(
                `conversations:${userId}`
            );
        });

        it("should not delete database records when Qdrant cleanup fails", async () => {
            conversationFindLeanMock.mockResolvedValue([
                {
                    _id: conversationObjectId,
                },
            ]);

            qdrantDeleteMock.mockRejectedValue(
                new Error("Qdrant unavailable")
            );

            await expect(
                clearUserConversationHistory(userId)
            ).rejects.toMatchObject({
                message: "Unable to clean up conversation memories. Please retry.",
                statusCode: 500,
            });

            expect(messageDeleteManyMock).not.toHaveBeenCalled();
            expect(conversationDeleteManyMock).not.toHaveBeenCalled();

            expect(redisDelMock).toHaveBeenCalledWith(
                `conversations:${userId}`,
                `conversation-messages:${userId}:${conversationObjectId}`
            );
        });

        it("should not delete database records when an attached image cannot be deleted", async () => {
            conversationFindLeanMock.mockResolvedValue([
                {
                    _id: conversationObjectId,
                },
            ]);

            messageFindLeanMock.mockResolvedValue([
                {
                    attachment: {
                        fileId,
                    },
                },
            ]);

            deleteMessageImageStrictMock.mockRejectedValue(
                new Error("Image deletion failed")
            );

            await expect(
                clearUserConversationHistory(userId)
            ).rejects.toMatchObject({
                message: "Unable to delete all attached images. Please retry.",
                statusCode: 500,
            });

            expect(messageDeleteManyMock).not.toHaveBeenCalled();
            expect(conversationDeleteManyMock).not.toHaveBeenCalled();
        });

        it("should continue cleanup when Redis cache invalidation fails", async () => {
            conversationFindLeanMock.mockResolvedValue([
                {
                    _id: conversationObjectId,
                },
            ]);

            messageDeleteManyMock.mockResolvedValue({
                deletedCount: 4,
            });

            conversationDeleteManyMock.mockResolvedValue({
                deletedCount: 1,
            });

            redisDelMock.mockRejectedValue(
                new Error("Redis unavailable")
            );

            const result = await clearUserConversationHistory(userId);

            expect(result).toEqual({
                deletedConversations: 1,
                deletedMessages: 4,
            });

            expect(loggerErrorMock).toHaveBeenCalled();
        });
    });
});
