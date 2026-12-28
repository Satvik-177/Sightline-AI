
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
    clearConversationMessagesMock,
    clearUserConversationHistoryMock
} = vi.hoisted(() => ({
    clearConversationMessagesMock: vi.fn(),
    clearUserConversationHistoryMock: vi.fn()
}));

vi.mock("../../src/services/conversation-maintenance.service.js", () => ({
    clearConversationMessages: clearConversationMessagesMock,
    clearUserConversationHistory: clearUserConversationHistoryMock
}));

import {
    clearConversationMessagesController,
    clearUserConversationHistoryController
} from "../../src/controllers/conversation-maintenance.controller.js";


describe("Conversation Maintenance Controller", () => {

    let req: Request;
    let res: Response;

    let statusMock: ReturnType<typeof vi.fn>;
    let jsonMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        req = {
            params: {},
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


    it("should clear conversation messages successfully", async () => {
        const result = {
            deletedCount: 5
        };

        req.params = {
            conversationId: "conversation-123"
        };

        clearConversationMessagesMock.mockResolvedValue(result);

        await clearConversationMessagesController(req, res);

        expect(clearConversationMessagesMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123"
        );

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            message: "Conversation messages cleared successfully",
            data: result
        });
    });


    it("should reject requests without authentication", async () => {
        req.user = undefined;

        req.params = {
            conversationId: "conversation-123"
        };

        await expect(
            clearConversationMessagesController(req, res)
        ).rejects.toThrow("Unauthorized");

        expect(clearConversationMessagesMock).not.toHaveBeenCalled();
    });


    it("should reject requests without a conversation ID", async () => {
        req.params = {};

        await expect(
            clearConversationMessagesController(req, res)
        ).rejects.toThrow("conversationId is required");

        expect(clearConversationMessagesMock).not.toHaveBeenCalled();
    });


    it("should resolve an array conversation ID using its first value", async () => {
        const result = {
            deletedCount: 3
        };

        req.params = {
            conversationId: ["conversation-123", "conversation-456"]
        } as unknown as Request["params"];

        clearConversationMessagesMock.mockResolvedValue(result);

        await clearConversationMessagesController(req, res);

        expect(clearConversationMessagesMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123"
        );

        expect(statusMock).toHaveBeenCalledWith(200);
    });


    it("should clear all conversation history successfully", async () => {
        const result = {
            deletedConversations: 4,
            deletedMessages: 12
        };

        clearUserConversationHistoryMock.mockResolvedValue(result);

        await clearUserConversationHistoryController(req, res);

        expect(clearUserConversationHistoryMock).toHaveBeenCalledWith(
            "user-123"
        );

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            message: "All conversation history cleared successfully",
            data: result
        });
    });


    it("should propagate service errors when clearing conversation messages", async () => {
        const error = new Error("Database operation failed");

        req.params = {
            conversationId: "conversation-123"
        };

        clearConversationMessagesMock.mockRejectedValue(error);

        await expect(
            clearConversationMessagesController(req, res)
        ).rejects.toThrow("Database operation failed");
    });

});
