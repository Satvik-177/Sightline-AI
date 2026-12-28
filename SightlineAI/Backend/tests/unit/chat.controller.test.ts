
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
    sendChatMessageMock,
    prepareMessageEditMock,
    streamChatMessageMock,
    streamRegenerateChatMessageMock
} = vi.hoisted(() => ({
    sendChatMessageMock: vi.fn(),
    prepareMessageEditMock: vi.fn(),
    streamChatMessageMock: vi.fn(),
    streamRegenerateChatMessageMock: vi.fn()
}));

vi.mock("../../src/services/chat.service.js", () => ({
    sendChatMessage: sendChatMessageMock,
    streamChatMessage: streamChatMessageMock,
    streamRegenerateChatMessage: streamRegenerateChatMessageMock
}));

vi.mock("../../src/services/message.service.js", () => ({
    prepareMessageEdit: prepareMessageEditMock
}));

import {
    prepareMessageEditController,
    sendChatMessageController
} from "../../src/controllers/chat.controller.js";

describe("Chat Controller - Non-Streaming", () => {

    let req: Request;
    let res: Response;

    let statusMock: ReturnType<typeof vi.fn>;
    let jsonMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        statusMock = vi.fn().mockReturnThis();
        jsonMock = vi.fn();

        req = {
            body: {},
            params: {},
            id: "request-123",
            user: {
                id: "user-123",
                tokenId: "token-123",
                expiresAt: new Date(),
                role: "user"
            }
        } as unknown as Request;

        res = {
            status: statusMock,
            json: jsonMock
        } as unknown as Response;
    });

    it("should prepare a message edit successfully", async () => {
        const result = {
            message: {
                id: "message-123",
                content: "Original message"
            }
        };

        req.params = {
            conversationId: "conversation-123",
            messageId: "message-123"
        };

        prepareMessageEditMock.mockResolvedValue(result);

        await prepareMessageEditController(req, res);

        expect(prepareMessageEditMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123",
            "message-123"
        );

        expect(statusMock).toHaveBeenCalledWith(200);
        expect(jsonMock).toHaveBeenCalledWith(result);
    });

    it("should reject edit preparation without authentication", async () => {
        req.user = undefined;

        await expect(
            prepareMessageEditController(req, res)
        ).rejects.toThrow("Authentication required");

        expect(prepareMessageEditMock).not.toHaveBeenCalled();
    });

    it("should reject invalid conversation or message IDs", async () => {
        req.params = {
            conversationId: ["invalid"],
            messageId: "message-123"
        } as unknown as Request["params"];

        await expect(
            prepareMessageEditController(req, res)
        ).rejects.toThrow("Invalid conversation or message ID");

        expect(prepareMessageEditMock).not.toHaveBeenCalled();
    });

    it("should send a chat message successfully", async () => {
        const result = {
            success: true,
            message: "Message sent"
        };

        req.params = {
            conversationId: "conversation-123"
        };

        req.body = {
            content: "  Hello Sightline AI  "
        };

        sendChatMessageMock.mockResolvedValue(result);

        await sendChatMessageController(req, res);

        expect(sendChatMessageMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123",
            "Hello Sightline AI",
            "request-123"
        );

        expect(statusMock).toHaveBeenCalledWith(200);
        expect(jsonMock).toHaveBeenCalledWith(result);
    });

    it("should reject invalid message data", async () => {
        req.params = {
            conversationId: "conversation-123"
        };

        req.body = {
            content: "   "
        };

        await expect(
            sendChatMessageController(req, res)
        ).rejects.toThrow("Invalid message data");

        expect(sendChatMessageMock).not.toHaveBeenCalled();
    });

    it("should forward service errors from message edit preparation", async () => {
        const error = new Error("Message not found");

        req.params = {
            conversationId: "conversation-123",
            messageId: "message-123"
        };

        prepareMessageEditMock.mockRejectedValue(error);

        await expect(
            prepareMessageEditController(req, res)
        ).rejects.toThrow("Message not found");
    });

});
