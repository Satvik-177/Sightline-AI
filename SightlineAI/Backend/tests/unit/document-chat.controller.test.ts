
/// <reference path="../../src/types/express.d.ts" />
import "multer";

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import type { Request, Response } from "express";

const {
    sendDocumentChatMessageMock,
    getMessageImageStreamMock,
    conversationFindOneMock,
    messageFindOneMock
} = vi.hoisted(() => ({
    sendDocumentChatMessageMock: vi.fn(),
    getMessageImageStreamMock: vi.fn(),
    conversationFindOneMock: vi.fn(),
    messageFindOneMock: vi.fn()
}));

vi.mock("../../src/services/document-chat.service.js", () => ({
    sendDocumentChatMessage: sendDocumentChatMessageMock
}));

vi.mock("../../src/services/message-image.service.js", () => ({
    getMessageImageStream: getMessageImageStreamMock
}));

vi.mock("../../src/Models/Conversation.js", () => ({
    Conversation: {
        findOne: conversationFindOneMock
    }
}));

vi.mock("../../src/Models/Message.js", () => ({
    Message: {
        findOne: messageFindOneMock
    }
}));

import {
    sendDocumentChatMessageController
} from "../../src/controllers/document-chat.controller.js";


describe("Document Chat Controller - Message Processing", () => {

    let req: Request;
    let res: Response;

    let statusMock: ReturnType<typeof vi.fn>;
    let jsonMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        req = {
            body: {
                question: "Summarize this document"
            },
            params: {
                conversationId: "conversation-123"
            },
            id: "request-123",
            user: {
                id: "user-123",
                tokenId: "token-123",
                expiresAt: new Date(),
                role: "user"
            },
            file: {
                buffer: Buffer.from("PDF test content"),
                mimetype: "application/pdf",
                originalname: "report.pdf"
            }
        } as unknown as Request;

        statusMock = vi.fn().mockReturnThis();
        jsonMock = vi.fn();

        res = {
            status: statusMock,
            json: jsonMock
        } as unknown as Response;
    });


    it("should process a document chat message successfully", async () => {
        const result = {
            success: true,
            answer: "This document contains a project report."
        };

        sendDocumentChatMessageMock.mockResolvedValue(result);

        await sendDocumentChatMessageController(req, res);

        expect(sendDocumentChatMessageMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123",
            "Summarize this document",
            req.file!.buffer,
            "application/pdf",
            "request-123",
            "report.pdf"
        );

        expect(statusMock).toHaveBeenCalledWith(200);
        expect(jsonMock).toHaveBeenCalledWith(result);
    });


    it("should reject requests without authentication", async () => {
        req.user = undefined;

        await expect(
            sendDocumentChatMessageController(req, res)
        ).rejects.toThrow("Authentication required");

        expect(sendDocumentChatMessageMock).not.toHaveBeenCalled();
    });


    it("should reject an invalid conversation ID", async () => {
        req.params = {
            conversationId: ["invalid"]
        } as unknown as Request["params"];

        await expect(
            sendDocumentChatMessageController(req, res)
        ).rejects.toThrow("Invalid conversation ID");

        expect(sendDocumentChatMessageMock).not.toHaveBeenCalled();
    });


    it("should reject invalid question data", async () => {
        req.body = {
            question: "   "
        };

        await expect(
            sendDocumentChatMessageController(req, res)
        ).rejects.toThrow("Invalid message data");

        expect(sendDocumentChatMessageMock).not.toHaveBeenCalled();
    });


    it("should reject requests without an uploaded document", async () => {
        req.file = undefined;

        await expect(
            sendDocumentChatMessageController(req, res)
        ).rejects.toThrow("Document upload is required");

        expect(sendDocumentChatMessageMock).not.toHaveBeenCalled();
    });


    it("should propagate document chat service errors", async () => {
        const error = new Error("Document processing failed");

        sendDocumentChatMessageMock.mockRejectedValue(error);

        await expect(
            sendDocumentChatMessageController(req, res)
        ).rejects.toThrow("Document processing failed");
    });

});
