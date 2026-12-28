import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

const {
    conversationFindOneMock,
    messageCreateMock,
    conversationUpdateOneMock,
    messageFindOneMock,
    messageDeleteManyMock,
    redisDelMock,
} = vi.hoisted(() => ({
    conversationFindOneMock: vi.fn(),
    messageCreateMock: vi.fn(),
    conversationUpdateOneMock: vi.fn(),
    messageFindOneMock: vi.fn(),
    messageDeleteManyMock: vi.fn(),
    redisDelMock: vi.fn(),
}));

vi.mock("../../src/Models/Conversation.js", () => ({
    Conversation: {
        findOne: conversationFindOneMock,
        updateOne: conversationUpdateOneMock,
    },
}));

vi.mock("../../src/Models/Message.js", () => ({
    Message: {
        create: messageCreateMock,
        findOne: messageFindOneMock,
        deleteMany: messageDeleteManyMock,
    },
}));

vi.mock("../../src/config/redis.js", () => ({
    redis: {
        del: redisDelMock,
    },
}));

import {
    saveUserMessage,
    prepareMessageEdit,
} from "../../src/services/message.service.js";

describe("Message Service", () => {
    const userId = "user-123";
    const conversationId = new Types.ObjectId().toString();
    const messageId = new Types.ObjectId().toString();

    const targetMessageId = new Types.ObjectId();
    const targetCreatedAt = new Date("2026-12-20T10:00:00.000Z");

    beforeEach(() => {
        vi.clearAllMocks();

        conversationFindOneMock.mockResolvedValue({
            _id: conversationId,
            userId,
        });

        messageCreateMock.mockResolvedValue({
            _id: messageId,
            role: "user",
            content: "Hello",
        });

        conversationUpdateOneMock.mockResolvedValue({
            acknowledged: true,
        });

        messageFindOneMock.mockResolvedValue({
            _id: targetMessageId,
            conversationId,
            role: "user",
            createdAt: targetCreatedAt,
        });

        messageDeleteManyMock.mockResolvedValue({
            deletedCount: 2,
        });

        redisDelMock.mockResolvedValue(1);
    });

    describe("saveUserMessage", () => {
        it("should save a user message when the conversation belongs to the user", async () => {
            const result = await saveUserMessage(
                userId,
                conversationId,
                "Hello"
            );

            expect(result).toEqual({
                _id: messageId,
                role: "user",
                content: "Hello",
            });

            expect(conversationFindOneMock).toHaveBeenCalledWith({
                _id: conversationId,
                userId,
            });

            expect(messageCreateMock).toHaveBeenCalledWith({
                conversationId,
                role: "user",
                content: "Hello",
            });

            expect(conversationUpdateOneMock).toHaveBeenCalledWith(
                { _id: conversationId },
                {
                    $set: {
                        updatedAt: expect.any(Date),
                    },
                }
            );
        });

        it("should throw 404 when the conversation does not exist or belong to the user", async () => {
            conversationFindOneMock.mockResolvedValue(null);

            await expect(
                saveUserMessage(userId, conversationId, "Hello")
            ).rejects.toMatchObject({
                message: "Conversation not found",
                statusCode: 404,
            });

            expect(messageCreateMock).not.toHaveBeenCalled();
            expect(conversationUpdateOneMock).not.toHaveBeenCalled();
        });

        it("should propagate an error when message creation fails", async () => {
            messageCreateMock.mockRejectedValue(
                new Error("Database write failed")
            );

            await expect(
                saveUserMessage(userId, conversationId, "Hello")
            ).rejects.toThrow("Database write failed");

            expect(conversationUpdateOneMock).not.toHaveBeenCalled();
        });

        it("should propagate an error when conversation timestamp update fails", async () => {
            conversationUpdateOneMock.mockRejectedValue(
                new Error("Update failed")
            );

            await expect(
                saveUserMessage(userId, conversationId, "Hello")
            ).rejects.toThrow("Update failed");

            expect(messageCreateMock).toHaveBeenCalledTimes(1);
        });
    });

    describe("prepareMessageEdit", () => {
        it("should delete the selected user message and all subsequent messages", async () => {
            const result = await prepareMessageEdit(
                userId,
                conversationId,
                messageId
            );

            expect(result).toEqual({
                success: true,
                message: "Message prepared for editing",
            });

            expect(conversationFindOneMock).toHaveBeenCalledWith({
                _id: conversationId,
                userId,
            });

            expect(messageFindOneMock).toHaveBeenCalledWith({
                _id: messageId,
                conversationId,
                role: "user",
            });

            expect(messageDeleteManyMock).toHaveBeenCalledWith({
                conversationId,
                $or: [
                    {
                        createdAt: {
                            $gt: targetCreatedAt,
                        },
                    },
                    {
                        createdAt: targetCreatedAt,
                        _id: {
                            $gte: targetMessageId,
                        },
                    },
                ],
            });

            expect(conversationUpdateOneMock).toHaveBeenCalledWith(
                { _id: conversationId },
                {
                    $set: {
                        updatedAt: expect.any(Date),
                    },
                }
            );

            expect(redisDelMock).toHaveBeenCalledWith(
                `conversations:${userId}`
            );

            expect(redisDelMock).toHaveBeenCalledWith(
                `conversation-messages:${userId}:${conversationId}`
            );
        });

        it("should reject an invalid conversation ID", async () => {
            await expect(
                prepareMessageEdit(userId, "invalid-id", messageId)
            ).rejects.toMatchObject({
                message: "Invalid conversation or message ID",
                statusCode: 400,
            });

            expect(conversationFindOneMock).not.toHaveBeenCalled();
            expect(messageFindOneMock).not.toHaveBeenCalled();
        });

        it("should reject an invalid message ID", async () => {
            await expect(
                prepareMessageEdit(userId, conversationId, "invalid-id")
            ).rejects.toMatchObject({
                message: "Invalid conversation or message ID",
                statusCode: 400,
            });

            expect(conversationFindOneMock).not.toHaveBeenCalled();
            expect(messageFindOneMock).not.toHaveBeenCalled();
        });

        it("should throw 404 when the conversation does not belong to the user", async () => {
            conversationFindOneMock.mockResolvedValue(null);

            await expect(
                prepareMessageEdit(userId, conversationId, messageId)
            ).rejects.toMatchObject({
                message: "Conversation not found",
                statusCode: 404,
            });

            expect(messageFindOneMock).not.toHaveBeenCalled();
            expect(messageDeleteManyMock).not.toHaveBeenCalled();
        });

        it("should throw 404 when the target user message does not exist", async () => {
            messageFindOneMock.mockResolvedValue(null);

            await expect(
                prepareMessageEdit(userId, conversationId, messageId)
            ).rejects.toMatchObject({
                message: "User message not found",
                statusCode: 404,
            });

            expect(messageDeleteManyMock).not.toHaveBeenCalled();
            expect(conversationUpdateOneMock).not.toHaveBeenCalled();
        });

        it("should not fail the edit when Redis cache invalidation fails", async () => {
            redisDelMock.mockRejectedValue(
                new Error("Redis unavailable")
            );

            const result = await prepareMessageEdit(
                userId,
                conversationId,
                messageId
            );

            expect(result).toEqual({
                success: true,
                message: "Message prepared for editing",
            });

            expect(messageDeleteManyMock).toHaveBeenCalledTimes(1);
            expect(conversationUpdateOneMock).toHaveBeenCalledTimes(1);
            expect(redisDelMock).toHaveBeenCalledTimes(2);
        });
    });
});
