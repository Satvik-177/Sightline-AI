import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

const {
    conversationCreateMock,
    conversationFindMock,
    conversationFindOneMock,
    conversationFindOneAndUpdateMock,
    conversationDeleteOneMock,
    conversationFindSortMock,
    conversationFindLeanMock,
    conversationFindOneSelectMock,
    conversationFindOneLeanMock,
    messageFindMock,
    messageDeleteManyMock,
    messageFindSortMock,
    messageFindLeanMock,
    redisGetMock,
    redisSetMock,
    redisDelMock,
    loggerDebugMock,
    loggerErrorMock
} = vi.hoisted(() => ({
    conversationCreateMock: vi.fn(),
    conversationFindMock: vi.fn(),
    conversationFindOneMock: vi.fn(),
    conversationFindOneAndUpdateMock: vi.fn(),
    conversationDeleteOneMock: vi.fn(),

    conversationFindSortMock: vi.fn(),
    conversationFindLeanMock: vi.fn(),

    conversationFindOneSelectMock: vi.fn(),
    conversationFindOneLeanMock: vi.fn(),

    messageFindMock: vi.fn(),
    messageDeleteManyMock: vi.fn(),
    messageFindSortMock: vi.fn(),
    messageFindLeanMock: vi.fn(),

    redisGetMock: vi.fn(),
    redisSetMock: vi.fn(),
    redisDelMock: vi.fn(),

    loggerDebugMock: vi.fn(),
    loggerErrorMock: vi.fn()
}));

vi.mock("../../src/Models/Conversation.js", () => ({
    Conversation: {
        create: conversationCreateMock,
        find: conversationFindMock,
        findOne: conversationFindOneMock,
        findOneAndUpdate: conversationFindOneAndUpdateMock,
        deleteOne: conversationDeleteOneMock
    }
}));

vi.mock("../../src/Models/Message.js", () => ({
    Message: {
        find: messageFindMock,
        deleteMany: messageDeleteManyMock
    }
}));

vi.mock("../../src/config/redis.js", () => ({
    redis: {
        get: redisGetMock,
        set: redisSetMock,
        del: redisDelMock
    }
}));

vi.mock("../../src/utils/logger.js", () => ({
    logger: {
        debug: loggerDebugMock,
        error: loggerErrorMock
    }
}));

import {
    createConversation,
    getUserConversations,
    getConversationMessages,
    renameConversation,
    deleteConversation
} from "../../src/services/conversation.service.js";


describe("Conversation Service", () => {

    beforeEach(() => {
        vi.clearAllMocks();

        redisGetMock.mockResolvedValue(null);
        redisSetMock.mockResolvedValue("OK");
        redisDelMock.mockResolvedValue(1);

        conversationFindMock.mockReturnValue({
            sort: conversationFindSortMock
        });

        conversationFindSortMock.mockReturnValue({
            lean: conversationFindLeanMock
        });

        conversationFindOneMock.mockReturnValue({
            select: conversationFindOneSelectMock
        });

        conversationFindOneSelectMock.mockReturnValue({
            lean: conversationFindOneLeanMock
        });

        messageFindMock.mockReturnValue({
            sort: messageFindSortMock
        });

        messageFindSortMock.mockReturnValue({
            lean: messageFindLeanMock
        });

        conversationFindLeanMock.mockResolvedValue([]);
        conversationFindOneLeanMock.mockResolvedValue({
            _id: "conversation-123"
        });
        messageFindLeanMock.mockResolvedValue([]);

        conversationDeleteOneMock.mockResolvedValue({
            deletedCount: 1
        });

        messageDeleteManyMock.mockResolvedValue({
            deletedCount: 2
        });
    });


    describe("createConversation", () => {

        it("should create a new conversation successfully", async () => {
            const conversation = {
                _id: "conversation-123",
                userId: "user-123",
                title: "New Conversation"
            };

            conversationCreateMock.mockResolvedValue(conversation);

            const result = await createConversation("user-123");

            expect(conversationCreateMock).toHaveBeenCalledWith({
                userId: "user-123",
                title: "New Conversation"
            });

            expect(redisDelMock).toHaveBeenCalledWith(
                "conversations:user-123"
            );

            expect(result).toEqual(conversation);
        });


        it("should still create a conversation when cache invalidation fails", async () => {
            const conversation = {
                _id: "conversation-123",
                userId: "user-123",
                title: "New Conversation"
            };

            conversationCreateMock.mockResolvedValue(conversation);

            redisDelMock.mockRejectedValue(
                new Error("Redis unavailable")
            );

            const result = await createConversation("user-123");

            expect(result).toEqual(conversation);
            expect(loggerErrorMock).toHaveBeenCalled();
        });

    });


    describe("getUserConversations", () => {

        it("should return cached conversations when cache exists", async () => {
            const conversations = [
                {
                    _id: "conversation-123",
                    title: "Existing conversation"
                }
            ];

            redisGetMock.mockResolvedValue(
                JSON.stringify(conversations)
            );

            const result = await getUserConversations("user-123");

            expect(redisGetMock).toHaveBeenCalledWith(
                "conversations:user-123"
            );

            expect(conversationFindMock).not.toHaveBeenCalled();
            expect(result).toEqual(conversations);
        });


        it("should fetch conversations from database on cache miss", async () => {
            const conversations = [
                {
                    _id: "conversation-123",
                    title: "Database conversation"
                }
            ];

            conversationFindLeanMock.mockResolvedValue(conversations);

            const result = await getUserConversations("user-123");

            expect(conversationFindMock).toHaveBeenCalledWith({
                userId: "user-123"
            });

            expect(conversationFindSortMock).toHaveBeenCalledWith({
                updatedAt: -1
            });

            expect(result).toEqual(conversations);
        });


        it("should cache database conversations for 30 seconds", async () => {
            const conversations = [
                {
                    _id: "conversation-123",
                    title: "Database conversation"
                }
            ];

            conversationFindLeanMock.mockResolvedValue(conversations);

            await getUserConversations("user-123");

            expect(redisSetMock).toHaveBeenCalledWith(
                "conversations:user-123",
                JSON.stringify(conversations),
                "EX",
                30
            );
        });


        it("should fall back to database when Redis cache read fails", async () => {
            const conversations = [
                {
                    _id: "conversation-123",
                    title: "Database conversation"
                }
            ];

            redisGetMock.mockRejectedValue(
                new Error("Redis unavailable")
            );

            conversationFindLeanMock.mockResolvedValue(conversations);

            const result = await getUserConversations("user-123");

            expect(conversationFindMock).toHaveBeenCalled();
            expect(result).toEqual(conversations);
            expect(loggerErrorMock).toHaveBeenCalled();
        });


        it("should return database conversations when Redis cache write fails", async () => {
            const conversations = [
                {
                    _id: "conversation-123",
                    title: "Database conversation"
                }
            ];

            conversationFindLeanMock.mockResolvedValue(conversations);

            redisSetMock.mockRejectedValue(
                new Error("Redis write failed")
            );

            const result = await getUserConversations("user-123");

            expect(result).toEqual(conversations);
            expect(loggerErrorMock).toHaveBeenCalled();
        });

    });


    describe("getConversationMessages", () => {

        it("should reject access when the conversation does not belong to the user", async () => {
            conversationFindOneLeanMock.mockResolvedValue(null);

            await expect(
                getConversationMessages(
                    "user-123",
                    "conversation-123"
                )
            ).rejects.toThrow("Conversation not found");

            expect(redisGetMock).not.toHaveBeenCalled();
            expect(messageFindMock).not.toHaveBeenCalled();
        });


        it("should return cached messages when cache exists", async () => {
            const messages = [
                {
                    _id: "message-123",
                    content: "Hello"
                }
            ];

            redisGetMock.mockResolvedValue(
                JSON.stringify(messages)
            );

            const result = await getConversationMessages(
                "user-123",
                "conversation-123"
            );

            expect(conversationFindOneMock).toHaveBeenCalledWith({
                _id: "conversation-123",
                userId: "user-123"
            });

            expect(redisGetMock).toHaveBeenCalledWith(
                "conversation-messages:user-123:conversation-123"
            );

            expect(messageFindMock).not.toHaveBeenCalled();
            expect(result).toEqual(messages);
        });


        it("should fetch messages from database on cache miss", async () => {
            const messages = [
                {
                    _id: "message-123",
                    content: "Hello"
                }
            ];

            messageFindLeanMock.mockResolvedValue(messages);

            const result = await getConversationMessages(
                "user-123",
                "conversation-123"
            );

            expect(messageFindMock).toHaveBeenCalledWith({
                conversationId: "conversation-123"
            });

            expect(messageFindSortMock).toHaveBeenCalledWith({
                createdAt: 1
            });

            expect(result).toEqual(messages);
        });


        it("should cache messages for 30 seconds", async () => {
            const messages = [
                {
                    _id: "message-123",
                    content: "Hello"
                }
            ];

            messageFindLeanMock.mockResolvedValue(messages);

            await getConversationMessages(
                "user-123",
                "conversation-123"
            );

            expect(redisSetMock).toHaveBeenCalledWith(
                "conversation-messages:user-123:conversation-123",
                JSON.stringify(messages),
                "EX",
                30
            );
        });

    });


    describe("renameConversation", () => {

        it("should rename a conversation successfully", async () => {
            const conversation = {
                _id: "conversation-123",
                title: "Updated title"
            };

            conversationFindOneAndUpdateMock.mockResolvedValue(
                conversation
            );

            const result = await renameConversation(
                "user-123",
                "conversation-123",
                "Updated title"
            );

            expect(conversationFindOneAndUpdateMock).toHaveBeenCalledWith(
                {
                    _id: "conversation-123",
                    userId: "user-123"
                },
                {
                    $set: {
                        title: "Updated title"
                    }
                },
                {
                    new: true,
                    runValidators: true
                }
            );

            expect(redisDelMock).toHaveBeenCalledWith(
                "conversations:user-123"
            );

            expect(result).toEqual(conversation);
        });


        it("should reject renaming a conversation that does not belong to the user", async () => {
            conversationFindOneAndUpdateMock.mockResolvedValue(null);

            await expect(
                renameConversation(
                    "user-123",
                    "conversation-123",
                    "Updated title"
                )
            ).rejects.toThrow("Conversation not found");

            expect(redisDelMock).not.toHaveBeenCalled();
        });

    });


    describe("deleteConversation", () => {

        it("should delete a conversation and its messages", async () => {
            await deleteConversation(
                "user-123",
                "conversation-123"
            );

            expect(conversationFindOneMock).toHaveBeenCalledWith({
                _id: "conversation-123",
                userId: "user-123"
            });

            expect(messageDeleteManyMock).toHaveBeenCalledWith({
                conversationId: "conversation-123"
            });

            expect(conversationDeleteOneMock).toHaveBeenCalledWith({
                _id: "conversation-123",
                userId: "user-123"
            });

            expect(redisDelMock).toHaveBeenCalledWith(
                "conversations:user-123"
            );

            expect(redisDelMock).toHaveBeenCalledWith(
                "conversation-messages:user-123:conversation-123"
            );
        });


        it("should reject deletion when the conversation does not belong to the user", async () => {
            conversationFindOneLeanMock.mockResolvedValue(null);

            await expect(
                deleteConversation(
                    "user-123",
                    "conversation-123"
                )
            ).rejects.toThrow("Conversation not found");

            expect(messageDeleteManyMock).not.toHaveBeenCalled();
            expect(conversationDeleteOneMock).not.toHaveBeenCalled();
            expect(redisDelMock).not.toHaveBeenCalled();
        });

    });

});
