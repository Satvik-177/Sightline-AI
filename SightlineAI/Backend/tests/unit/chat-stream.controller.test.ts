
/// <reference path="../../src/types/express.d.ts" />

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
    streamChatMessageMock,
    streamRegenerateChatMessageMock
} = vi.hoisted(() => ({
    streamChatMessageMock: vi.fn(),
    streamRegenerateChatMessageMock: vi.fn()
}));

vi.mock("../../src/services/chat.service.js", () => ({
    sendChatMessage: vi.fn(),
    streamChatMessage: streamChatMessageMock,
    streamRegenerateChatMessage: streamRegenerateChatMessageMock
}));

vi.mock("../../src/services/message.service.js", () => ({
    prepareMessageEdit: vi.fn()
}));

import {
    streamChatMessageController,
    streamRegenerateChatMessageController
} from "../../src/controllers/chat.controller.js";


describe("Chat Controller - Streaming", () => {

    let req: Request;
    let res: Response;

    let statusMock: ReturnType<typeof vi.fn>;
    let setHeaderMock: ReturnType<typeof vi.fn>;
    let flushHeadersMock: ReturnType<typeof vi.fn>;
    let writeMock: ReturnType<typeof vi.fn>;
    let endMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        const requestEmitter = new EventEmitter();

        req = Object.assign(requestEmitter, {
            body: {
                content: "Hello Sightline AI"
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
            }
        }) as unknown as Request;

        const responseEmitter = new EventEmitter();

        statusMock = vi.fn().mockReturnThis();
        setHeaderMock = vi.fn();
        flushHeadersMock = vi.fn();
        writeMock = vi.fn().mockReturnValue(true);
        endMock = vi.fn();

        res = Object.assign(responseEmitter, {
            status: statusMock,
            setHeader: setHeaderMock,
            flushHeaders: flushHeadersMock,
            write: writeMock,
            end: endMock,
            writableEnded: false,
            destroyed: false
        }) as unknown as Response;
    });


    it("should stream chat chunks and send a done event", async () => {

        streamChatMessageMock.mockImplementation(
            async function* () {
                yield "Hello";
                yield " world";
            }
        );

        await streamChatMessageController(req, res);

        expect(streamChatMessageMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123",
            "Hello Sightline AI",
            "request-123",
            expect.any(AbortSignal)
        );

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(setHeaderMock).toHaveBeenCalledWith(
            "Content-Type",
            "text/event-stream"
        );

        expect(setHeaderMock).toHaveBeenCalledWith(
            "Cache-Control",
            "no-cache, no-transform"
        );

        expect(flushHeadersMock).toHaveBeenCalledOnce();

        expect(writeMock).toHaveBeenNthCalledWith(
            1,
            'event: chunk\ndata: {"content":"Hello"}\n\n'
        );

        expect(writeMock).toHaveBeenNthCalledWith(
            2,
            'event: chunk\ndata: {"content":" world"}\n\n'
        );

        expect(writeMock).toHaveBeenNthCalledWith(
            3,
            'event: done\ndata: {"success":true}\n\n'
        );

        expect(endMock).toHaveBeenCalledOnce();
    });


    it("should send an error event when streaming fails", async () => {

        streamChatMessageMock.mockImplementation(
            async function* () {
                throw new Error("AI provider failed");
            }
        );

        await streamChatMessageController(req, res);

        expect(writeMock).toHaveBeenCalledWith(
            'event: error\ndata: {"message":"Streaming failed"}\n\n'
        );

        expect(endMock).toHaveBeenCalledOnce();
    });


    it("should abort streaming when the client disconnects", async () => {

        let signal: AbortSignal | undefined;

        let notifyStarted!: () => void;
        let releaseStream!: () => void;

        const streamStarted = new Promise<void>((resolve) => {
            notifyStarted = resolve;
        });

        const streamGate = new Promise<void>((resolve) => {
            releaseStream = resolve;
        });

        streamChatMessageMock.mockImplementation(
            async function* (
                _userId: string,
                _conversationId: string,
                _content: string,
                _requestId: string,
                abortSignal: AbortSignal
            ) {
                signal = abortSignal;

                notifyStarted();

                await streamGate;

                yield "This chunk should not be sent";
            }
        );

        const controllerPromise = streamChatMessageController(req, res);

        await streamStarted;

        req.emit("aborted");

        releaseStream();

        await controllerPromise;

        expect(signal?.aborted).toBe(true);

        expect(writeMock).not.toHaveBeenCalled();

        expect(endMock).not.toHaveBeenCalled();
    });


    it("should stream regenerated chat messages successfully", async () => {

        req.params = {
            conversationId: "conversation-123",
            messageId: "message-123"
        };

        streamRegenerateChatMessageMock.mockImplementation(
            async function* () {
                yield "Regenerated";
                yield " response";
            }
        );

        await streamRegenerateChatMessageController(req, res);

        expect(streamRegenerateChatMessageMock).toHaveBeenCalledWith(
            "user-123",
            "conversation-123",
            "message-123",
            "request-123",
            expect.any(AbortSignal)
        );

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(writeMock).toHaveBeenCalledWith(
            'event: chunk\ndata: {"content":"Regenerated"}\n\n'
        );

        expect(writeMock).toHaveBeenCalledWith(
            'event: chunk\ndata: {"content":" response"}\n\n'
        );

        expect(writeMock).toHaveBeenCalledWith(
            'event: done\ndata: {"success":true}\n\n'
        );

        expect(endMock).toHaveBeenCalledOnce();
    });

});
