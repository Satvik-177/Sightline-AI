
/// <reference path="../../src/types/express.d.ts" />

import "multer";

import { EventEmitter } from "node:events";

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import type { Request, Response } from "express";

const {
    sendImageChatMessageMock,
    getMessageImageStreamMock,
    conversationFindOneMock,
    messageFindOneMock
} = vi.hoisted(() => ({
    sendImageChatMessageMock: vi.fn(),
    getMessageImageStreamMock: vi.fn(),
    conversationFindOneMock: vi.fn(),
    messageFindOneMock: vi.fn()
}));

vi.mock("../../src/services/image-chat.service.js", () => ({
    sendImageChatMessage: sendImageChatMessageMock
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
    sendImageChatMessageController,
    getMessageImageController
} from "../../src/controllers/image-chat.controller.js";


describe("Image Chat Controller - Message Processing", () => {

    let req: Request;
    let res: Response;

    let statusMock: ReturnType<typeof vi.fn>;
    let jsonMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        req = {
            body: {
                question: "Describe this image"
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
                buffer: Buffer.from("image test content"),
                mimetype: "image/png",
                originalname: "photo.png"
            }
        } as unknown as Request;

        statusMock = vi.fn().mockReturnThis();
        jsonMock = vi.fn();

        res = {
            status: statusMock,
            json: jsonMock
        } as unknown as Response;
    });


    it("should process an image chat message successfully", async () => {
        const result = {
            success: true,
            answer: "The image shows a landscape."
        };

        sendImageChatMessageMock.mockResolvedValue(result);

        await sendImageChatMessageController(req, res);

        expect(sendImageChatMessageMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123",
            "Describe this image",
            req.file!.buffer,
            "image/png",
            "request-123",
            "photo.png"
        );

        expect(statusMock).toHaveBeenCalledWith(200);
        expect(jsonMock).toHaveBeenCalledWith(result);
    });


    it("should reject requests without authentication", async () => {
        req.user = undefined;

        await expect(
            sendImageChatMessageController(req, res)
        ).rejects.toThrow("Authentication required");

        expect(sendImageChatMessageMock).not.toHaveBeenCalled();
    });


    it("should reject an invalid conversation ID", async () => {
        req.params.conversationId = ["invalid"] as unknown as string;

        await expect(
            sendImageChatMessageController(req, res)
        ).rejects.toThrow("Invalid conversation ID");

        expect(sendImageChatMessageMock).not.toHaveBeenCalled();
    });


    it("should reject invalid question data", async () => {
        req.body = {
            question: "   "
        };

        await expect(
            sendImageChatMessageController(req, res)
        ).rejects.toThrow("Invalid message data");

        expect(sendImageChatMessageMock).not.toHaveBeenCalled();
    });


    it("should reject requests without an uploaded image", async () => {
        req.file = undefined;

        await expect(
            sendImageChatMessageController(req, res)
        ).rejects.toThrow("Image upload is required");

        expect(sendImageChatMessageMock).not.toHaveBeenCalled();
    });


    it("should propagate image chat service errors", async () => {
        sendImageChatMessageMock.mockRejectedValue(
            new Error("Image processing failed")
        );

        await expect(
            sendImageChatMessageController(req, res)
        ).rejects.toThrow("Image processing failed");
    });

});


describe("Image Chat Controller - Image Retrieval", () => {

    let req: Request;
    let res: Response;

    let statusMock: ReturnType<typeof vi.fn>;
    let setHeaderMock: ReturnType<typeof vi.fn>;
    let endMock: ReturnType<typeof vi.fn>;
    let destroyMock: ReturnType<typeof vi.fn>;

    let stream: EventEmitter & {
        pipe: ReturnType<typeof vi.fn>;
    };

    let conversationSelectMock: ReturnType<typeof vi.fn>;
    let conversationLeanMock: ReturnType<typeof vi.fn>;

    let messageSelectMock: ReturnType<typeof vi.fn>;
    let messageLeanMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        conversationLeanMock = vi.fn().mockResolvedValue({
            _id: "conversation-123"
        });

        conversationSelectMock = vi.fn().mockReturnValue({
            lean: conversationLeanMock
        });

        conversationFindOneMock.mockReturnValue({
            select: conversationSelectMock
        });

        messageLeanMock = vi.fn().mockResolvedValue({
            attachment: {
                mimeType: "image/png",
                fileId: "image-123",
                filename: "photo.png"
            }
        });

        messageSelectMock = vi.fn().mockReturnValue({
            lean: messageLeanMock
        });

        messageFindOneMock.mockReturnValue({
            select: messageSelectMock
        });

        stream = Object.assign(new EventEmitter(), {
            pipe: vi.fn()
        });

        getMessageImageStreamMock.mockResolvedValue({
            stream,
            size: 2048
        });

        req = {
            params: {
                conversationId: "conversation-123",
                messageId: "message-123"
            },
            user: {
                id: "user-123",
                tokenId: "token-123",
                expiresAt: new Date(),
                role: "user"
            }
        } as unknown as Request;

        statusMock = vi.fn().mockReturnThis();
        setHeaderMock = vi.fn();
        endMock = vi.fn();
        destroyMock = vi.fn();

        res = {
            status: statusMock,
            setHeader: setHeaderMock,
            end: endMock,
            destroy: destroyMock,
            headersSent: false
        } as unknown as Response;
    });


    it("should retrieve and stream an image successfully", async () => {
        await getMessageImageController(req, res);

        expect(conversationFindOneMock).toHaveBeenCalledWith({
            _id: "conversation-123",
            userId: "user-123"
        });

        expect(messageFindOneMock).toHaveBeenCalledWith({
            _id: "message-123",
            conversationId: "conversation-123",
            role: "user"
        });

        expect(getMessageImageStreamMock).toHaveBeenCalledWith(
            "image-123"
        );

        expect(setHeaderMock).toHaveBeenCalledWith(
            "Content-Type",
            "image/png"
        );

        expect(setHeaderMock).toHaveBeenCalledWith(
            "Content-Length",
            2048
        );

        expect(setHeaderMock).toHaveBeenCalledWith(
            "Content-Disposition",
            'inline; filename="photo.png"'
        );

        expect(setHeaderMock).toHaveBeenCalledWith(
            "Cache-Control",
            "private, max-age=3600"
        );

        expect(stream.pipe).toHaveBeenCalledWith(res);
    });


    it("should reject requests without authentication", async () => {
        req.user = undefined;

        await expect(
            getMessageImageController(req, res)
        ).rejects.toThrow("Authentication required");

        expect(conversationFindOneMock).not.toHaveBeenCalled();
    });


    it("should reject invalid conversation or message IDs", async () => {
        req.params.messageId = ["invalid"] as unknown as string;

        await expect(
            getMessageImageController(req, res)
        ).rejects.toThrow("Invalid conversation or message ID");

        expect(conversationFindOneMock).not.toHaveBeenCalled();
    });


    it("should reject requests when the conversation does not belong to the user", async () => {
        conversationLeanMock.mockResolvedValue(null);

        await expect(
            getMessageImageController(req, res)
        ).rejects.toThrow("Conversation not found");

        expect(messageFindOneMock).not.toHaveBeenCalled();
    });


    it("should reject requests when the image attachment is missing", async () => {
        messageLeanMock.mockResolvedValue({
            attachment: null
        });

        await expect(
            getMessageImageController(req, res)
        ).rejects.toThrow("Image attachment not found");

        expect(getMessageImageStreamMock).not.toHaveBeenCalled();
    });


    it("should handle stream errors before response headers are sent", async () => {
        await getMessageImageController(req, res);

        stream.emit("error", new Error("Image stream failed"));

        expect(statusMock).toHaveBeenCalledWith(500);
        expect(endMock).toHaveBeenCalled();
        expect(destroyMock).not.toHaveBeenCalled();
    });


    it("should destroy the response when a stream errors after headers are sent", async () => {
        res.headersSent = true;

        await getMessageImageController(req, res);

        stream.emit("error", new Error("Image stream failed"));

        expect(destroyMock).toHaveBeenCalled();
        expect(endMock).not.toHaveBeenCalled();
    });


    it("should use the image attachment filename in the response header", async () => {
        messageLeanMock.mockResolvedValue({
            attachment: {
                mimeType: "image/jpeg",
                fileId: "image-456",
                filename: "my photo.jpg"
            }
        });

        await getMessageImageController(req, res);

        expect(setHeaderMock).toHaveBeenCalledWith(
            "Content-Disposition",
            'inline; filename="my%20photo.jpg"'
        );
    });

});

