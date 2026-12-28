
/// <reference path="../../src/types/express.d.ts" />

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import type { Request, Response } from "express";

const {
    createConversationMock,
    getConversationMessagesMock,
    getUserConversationsMock,
    renameConversationMock,
    deleteConversationMock,
    getUserMemoriesMock,
    deleteUserMemoryMock
} = vi.hoisted(() => ({
    createConversationMock: vi.fn(),
    getConversationMessagesMock: vi.fn(),
    getUserConversationsMock: vi.fn(),
    renameConversationMock: vi.fn(),
    deleteConversationMock: vi.fn(),
    getUserMemoriesMock: vi.fn(),
    deleteUserMemoryMock: vi.fn()
}));

vi.mock("../../src/services/conversation.service.js", () => ({
    createConversation: createConversationMock,
    getConversationMessages: getConversationMessagesMock,
    getUserConversations: getUserConversationsMock,
    renameConversation: renameConversationMock,
    deleteConversation: deleteConversationMock
}));

vi.mock("../../src/services/memory.service.js", () => ({
    getUserMemories: getUserMemoriesMock,
    deleteUserMemory: deleteUserMemoryMock
}));

import {
    createConversationController,
    getUserConversationsController,
    getConversationMessageController,
    renameConversationController,
    deleteConversationController
} from "../../src/controllers/conversation.controller.js";


describe("Conversation Controller - CRUD Operations", () => {

    let req: Request;
    let res: Response;

    let statusMock: ReturnType<typeof vi.fn>;
    let jsonMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        req = {
            body: {},
            params: {},
            query: {},
            user: {
                id: "user-123",
                tokenId: "token-123",
                expiresAt: new Date(),
                role: "user"
            }
        } as unknown as Request;

        statusMock = vi.fn().mockReturnThis();
        jsonMock = vi.fn();

        res = {
            status: statusMock,
            json: jsonMock
        } as unknown as Response;
    });


    it("should create a conversation successfully", async () => {
        const conversation = {
            id: "conversation-123",
            title: "New Conversation"
        };

        createConversationMock.mockResolvedValue(conversation);

        await createConversationController(req, res);

        expect(createConversationMock).toHaveBeenCalledWith("user-123");

        expect(statusMock).toHaveBeenCalledWith(201);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            data: conversation
        });
    });


    it("should reject conversation creation without authentication", async () => {
        req.user = undefined;

        await expect(
            createConversationController(req, res)
        ).rejects.toThrow("Authentication required");

        expect(createConversationMock).not.toHaveBeenCalled();
    });


    it("should fetch all user conversations successfully", async () => {
        const conversations = [
            { id: "conversation-1", title: "First" },
            { id: "conversation-2", title: "Second" }
        ];

        getUserConversationsMock.mockResolvedValue(conversations);

        await getUserConversationsController(req, res);

        expect(getUserConversationsMock).toHaveBeenCalledWith("user-123");

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            results: 2,
            data: conversations
        });
    });


    it("should fetch conversation messages successfully", async () => {
        const messages = [
            { id: "message-1", content: "Hello" },
            { id: "message-2", content: "Hi there" }
        ];

        req.params = {
            conversationId: "conversation-123"
        };

        getConversationMessagesMock.mockResolvedValue(messages);

        await getConversationMessageController(req, res);

        expect(getConversationMessagesMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123"
        );

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            results: 2,
            data: messages
        });
    });


    it("should reject an invalid conversation ID when fetching messages", async () => {
        req.params = {
            conversationId: ["invalid"]
        } as unknown as Request["params"];

        await expect(
            getConversationMessageController(req, res)
        ).rejects.toThrow("Invalid conversationId");

        expect(getConversationMessagesMock).not.toHaveBeenCalled();
    });


    it("should rename a conversation successfully", async () => {
        const conversation = {
            id: "conversation-123",
            title: "Updated Project"
        };

        req.params = {
            conversationId: "conversation-123"
        };

        req.body = {
            title: "  Updated Project  "
        };

        renameConversationMock.mockResolvedValue(conversation);

        await renameConversationController(req, res);

        expect(renameConversationMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123",
            "Updated Project"
        );

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            data: conversation
        });
    });


    it("should reject an invalid conversation title", async () => {
        req.params = {
            conversationId: "conversation-123"
        };

        req.body = {
            title: "   "
        };

        await expect(
            renameConversationController(req, res)
        ).rejects.toThrow(
            "Title must contain between 1 and 120 characters"
        );

        expect(renameConversationMock).not.toHaveBeenCalled();
    });


    it("should reject a conversation title longer than 120 characters", async () => {
        req.params = {
            conversationId: "conversation-123"
        };

        req.body = {
            title: "A".repeat(121)
        };

        await expect(
            renameConversationController(req, res)
        ).rejects.toThrow(
            "Title must contain between 1 and 120 characters"
        );

        expect(renameConversationMock).not.toHaveBeenCalled();
    });


    it("should delete a conversation successfully", async () => {
        req.params = {
            conversationId: "conversation-123"
        };

        deleteConversationMock.mockResolvedValue(undefined);

        await deleteConversationController(req, res);

        expect(deleteConversationMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123"
        );

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            message: "Conversation deleted successfully"
        });
    });


    it("should reject conversation deletion without authentication", async () => {
        req.user = undefined;

        req.params = {
            conversationId: "conversation-123"
        };

        await expect(
            deleteConversationController(req, res)
        ).rejects.toThrow("Authentication required");

        expect(deleteConversationMock).not.toHaveBeenCalled();
    });

});
