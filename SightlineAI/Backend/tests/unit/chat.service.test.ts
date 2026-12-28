import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    conversationFindOne: vi.fn(),
    conversationUpdateOne: vi.fn(),

    messageFind: vi.fn(),
    messageFindOne: vi.fn(),
    messageCreate: vi.fn(),

    saveUserMessage: vi.fn(),

    generateConversationSummary: vi.fn(),
    generateAiResponse: vi.fn(),
    streamAiResponse: vi.fn(),

    runChatWorkflow: vi.fn(),
    classifyChatIntent: vi.fn(),
    retrieveRelevantMemories: vi.fn(),

    addEmbeddingJob: vi.fn(),

    redisDel: vi.fn(),

    loggerInfo: vi.fn(),
    loggerWarn: vi.fn(),
    loggerError: vi.fn(),
}));

vi.mock("../../src/Models/Conversation.js", () => ({
    Conversation: {
        findOne: mocks.conversationFindOne,
        updateOne: mocks.conversationUpdateOne,
    },
}));

vi.mock("../../src/Models/Message.js", () => ({
    Message: {
        find: mocks.messageFind,
        findOne: mocks.messageFindOne,
        create: mocks.messageCreate,
    },
}));

vi.mock("../../src/utils/logger.js", () => ({
    logger: {
        info: mocks.loggerInfo,
        warn: mocks.loggerWarn,
        error: mocks.loggerError,
    },
}));

vi.mock("../../src/config/redis.js", () => ({
    redis: {
        del: mocks.redisDel,
    },
}));

vi.mock("../../src/services/ai.service.js", () => ({
    generateConversationSummary: mocks.generateConversationSummary,
    generateAiResponse: mocks.generateAiResponse,
    streamAiResponse: mocks.streamAiResponse,
}));

vi.mock("../../src/services/chat.graph.js", () => ({
    runChatWorkflow: mocks.runChatWorkflow,
}));

vi.mock("../../src/services/intent.service.js", () => ({
    classifyChatIntent: mocks.classifyChatIntent,
}));

vi.mock("../../src/services/message.service.js", () => ({
    saveUserMessage: mocks.saveUserMessage,
}));

vi.mock("../../src/services/memory.service.js", () => ({
    retrieveRelevantMemories: mocks.retrieveRelevantMemories,
}));

vi.mock("../../src/queues/embedding.queue.js", () => ({
    addEmbeddingJob: mocks.addEmbeddingJob,
}));

import {
    sendChatMessage,
    streamChatMessage,
    streamRegenerateChatMessage,
} from "../../src/services/chat.service.js";

function createQuery<T>(value: T) {
    const query: any = {
        sort: vi.fn(() => query),
        limit: vi.fn(() => query),
        select: vi.fn(() => query),
        lean: vi.fn(() => query),

        then(
            resolve: (value: T) => unknown,
            reject: (reason: unknown) => unknown
        ) {
            return Promise.resolve(value).then(resolve, reject);
        },
    };

    return query;
}

async function* createStream(chunks: any[]) {
    for (const chunk of chunks) {
        yield chunk;
    }
}

function createUserMessage() {
    return {
        _id: {
            toString: () => "user-message-id",
        },
        role: "user",
        content: "Hello assistant",
        createdAt: new Date("2026-01-01T10:00:00.000Z"),
    };
}

function createAssistantMessage(content = "Hello from AI") {
    return {
        _id: {
            toString: () => "assistant-message-id",
        },
        role: "assistant",
        content,
        createdAt: new Date("2026-01-01T10:01:00.000Z"),
        save: vi.fn().mockResolvedValue(undefined),
    };
}

function createConversation(overrides: Record<string, any> = {}) {
    return {
        _id: "conversation-id",
        userId: "user-id",
        title: "New Conversation",
        summary: "",
        summaryThroughMessageId: null,
        ...overrides,
    };
}

const userId = "user-id";
const conversationId = "conversation-id";
const requestId = "request-123";
const content = "Hello assistant";

describe("Chat Service", () => {
    let conversation: ReturnType<typeof createConversation>;
    let userMessage: ReturnType<typeof createUserMessage>;
    let assistantMessage: ReturnType<typeof createAssistantMessage>;

    beforeEach(() => {
        vi.clearAllMocks();

        conversation = createConversation();
        userMessage = createUserMessage();
        assistantMessage = createAssistantMessage();

        mocks.conversationFindOne.mockImplementation(() =>
            createQuery(conversation)
        );

        mocks.conversationUpdateOne.mockResolvedValue({
            acknowledged: true,
            modifiedCount: 1,
        });

        mocks.messageFind.mockImplementation(() =>
            createQuery([])
        );

        mocks.messageFindOne.mockImplementation(() =>
            createQuery(null)
        );

        mocks.messageCreate.mockResolvedValue(assistantMessage);

        mocks.saveUserMessage.mockResolvedValue(userMessage);

        mocks.generateConversationSummary.mockResolvedValue(
            "Updated conversation summary"
        );

        mocks.generateAiResponse.mockResolvedValue(
            "Generated conversation title"
        );

        mocks.streamAiResponse.mockResolvedValue(
            createStream([
                { content: "Hello " },
                { content: "from AI" },
            ])
        );

        mocks.runChatWorkflow.mockResolvedValue("Hello from AI");

        mocks.classifyChatIntent.mockResolvedValue({
            intent: "general",
            failed: false,
        });

        mocks.retrieveRelevantMemories.mockResolvedValue([]);

        mocks.addEmbeddingJob.mockResolvedValue(undefined);

        mocks.redisDel.mockResolvedValue(1);
    });

    // --------------------------------------------------
    // sendChatMessage
    // --------------------------------------------------

    describe("sendChatMessage", () => {
        it("should save the user message and return the assistant response", async () => {
            const result = await sendChatMessage(
                userId,
                conversationId,
                content,
                requestId
            );

            expect(mocks.saveUserMessage).toHaveBeenCalledWith(
                userId,
                conversationId,
                content
            );

            expect(mocks.classifyChatIntent).toHaveBeenCalledWith(content);

            expect(mocks.runChatWorkflow).toHaveBeenCalled();

            expect(mocks.messageCreate).toHaveBeenCalledWith({
                conversationId,
                role: "assistant",
                content: "Hello from AI",
            });

            expect(result).toEqual({
                userMessage,
                assistantMessage,
            });
        });

        it("should include image context in the AI workflow without saving it as user content", async () => {
            const imageContext = "A picture of a red car";

            await sendChatMessage(
                userId,
                conversationId,
                content,
                requestId,
                imageContext
            );

            const workflowMessages =
                mocks.runChatWorkflow.mock.calls[0]?.[0];

            expect(workflowMessages).toBeDefined();

            expect(
                workflowMessages.some((message: any) =>
                    String(message.content).includes(imageContext)
                )
            ).toBe(true);

            expect(mocks.saveUserMessage).toHaveBeenCalledWith(
                userId,
                conversationId,
                content
            );
        });

        it("should ignore empty image context", async () => {
            await sendChatMessage(
                userId,
                conversationId,
                content,
                requestId,
                "   "
            );

            const workflowMessages =
                mocks.runChatWorkflow.mock.calls[0]?.[0];

            expect(
                workflowMessages.some((message: any) =>
                    String(message.content).includes("image analysis model")
                )
            ).toBe(false);
        });

        it("should propagate AppError from the chat workflow", async () => {
            const { AppError } = await import(
                "../../src/utils/AppError.js"
            );

            mocks.runChatWorkflow.mockRejectedValue(
                new AppError("Custom workflow error", 400)
            );

            await expect(
                sendChatMessage(
                    userId,
                    conversationId,
                    content,
                    requestId
                )
            ).rejects.toMatchObject({
                message: "Custom workflow error",
                statusCode: 400,
            });
        });

        it("should convert unexpected workflow errors into a 503 AppError", async () => {
            mocks.runChatWorkflow.mockRejectedValue(
                new Error("AI provider unavailable")
            );

            await expect(
                sendChatMessage(
                    userId,
                    conversationId,
                    content,
                    requestId
                )
            ).rejects.toMatchObject({
                message: "AI service is temporarily unavailable",
                statusCode: 503,
            });

            expect(mocks.loggerError).toHaveBeenCalled();
        });

        it("should log intent classification failure and continue with general intent", async () => {
            mocks.classifyChatIntent.mockResolvedValue({
                intent: "general",
                failed: true,
            });

            await sendChatMessage(
                userId,
                conversationId,
                content,
                requestId
            );

            expect(mocks.loggerWarn).toHaveBeenCalled();
            expect(mocks.runChatWorkflow).toHaveBeenCalled();
        });

        it("should not fail when conversation cache invalidation fails", async () => {
            mocks.redisDel.mockRejectedValue(
                new Error("Redis unavailable")
            );

            const result = await sendChatMessage(
                userId,
                conversationId,
                content,
                requestId
            );

            expect(result.assistantMessage).toBe(assistantMessage);
            expect(mocks.loggerError).toHaveBeenCalled();
        });
    });

    // --------------------------------------------------
    // streamChatMessage
    // --------------------------------------------------

    describe("streamChatMessage", () => {
        it("should stream response chunks and persist the complete assistant response", async () => {
            const chunks: string[] = [];

            const generator = streamChatMessage(
                userId,
                conversationId,
                content,
                requestId
            );

            for await (const chunk of generator) {
                chunks.push(chunk);
            }

            expect(chunks).toEqual([
                "Hello ",
                "from AI",
            ]);

            expect(mocks.streamAiResponse).toHaveBeenCalled();

            expect(mocks.messageCreate).toHaveBeenCalledWith({
                conversationId,
                role: "assistant",
                content: "Hello from AI",
            });

            expect(mocks.addEmbeddingJob).toHaveBeenCalledTimes(2);
        });

        it("should pass the abort signal to the AI streaming service", async () => {
            const controller = new AbortController();

            const generator = streamChatMessage(
                userId,
                conversationId,
                content,
                requestId,
                controller.signal
            );

            const chunks: string[] = [];

            for await (const chunk of generator) {
                chunks.push(chunk);
            }

            expect(mocks.streamAiResponse).toHaveBeenCalledWith(
                expect.any(Array),
                controller.signal
            );

            expect(chunks.length).toBeGreaterThan(0);
        });

        it("should handle text blocks inside array content", async () => {
            mocks.streamAiResponse.mockResolvedValue(
                createStream([
                    {
                        content: [
                            { type: "text", text: "First " },
                            { type: "image", image_url: "ignored" },
                            { type: "text", text: "Second" },
                        ],
                    },
                ])
            );

            const chunks: string[] = [];

            for await (const chunk of streamChatMessage(
                userId,
                conversationId,
                content,
                requestId
            )) {
                chunks.push(chunk);
            }

            expect(chunks).toEqual(["First Second"]);
        });

        it("should skip chunks without text content", async () => {
            mocks.streamAiResponse.mockResolvedValue(
                createStream([
                    { content: "" },
                    { content: [] },
                    { content: "Valid response" },
                ])
            );

            const chunks: string[] = [];

            for await (const chunk of streamChatMessage(
                userId,
                conversationId,
                content,
                requestId
            )) {
                chunks.push(chunk);
            }

            expect(chunks).toEqual(["Valid response"]);
        });

        it("should throw AbortError when already cancelled before streaming", async () => {
            const controller = new AbortController();
            controller.abort();

            const generator = streamChatMessage(
                userId,
                conversationId,
                content,
                requestId,
                controller.signal
            );

            await expect(generator.next()).rejects.toMatchObject({
                name: "AbortError",
                message: "Chat generation was cancelled.",
            });

            expect(mocks.streamAiResponse).not.toHaveBeenCalled();
        });

        it("should stop streaming when cancellation occurs during generation", async () => {
            const controller = new AbortController();

            async function* cancelledStream() {
                yield { content: "First chunk" };

                controller.abort();

                yield { content: "Second chunk" };
            }

            mocks.streamAiResponse.mockResolvedValue(
                cancelledStream()
            );

            const chunks: string[] = [];

            for await (const chunk of streamChatMessage(
                userId,
                conversationId,
                content,
                requestId,
                controller.signal
            )) {
                chunks.push(chunk);
            }

            expect(chunks).toEqual(["First chunk"]);
            expect(mocks.messageCreate).not.toHaveBeenCalled();
        });

        it("should convert streaming errors into a 503 AppError", async () => {
            mocks.streamAiResponse.mockRejectedValue(
                new Error("Provider stream failed")
            );

            const generator = streamChatMessage(
                userId,
                conversationId,
                content,
                requestId
            );

            await expect(async () => {
                for await (const _chunk of generator) {
                    // Consume the stream.
                }
            }).rejects.toMatchObject({
                message: "AI service is temporarily unavailable",
                statusCode: 503,
            });
        });

        it("should throw 502 when AI returns an empty response", async () => {
            mocks.streamAiResponse.mockResolvedValue(
                createStream([
                    { content: "" },
                    { content: "   " },
                ])
            );

            const generator = streamChatMessage(
                userId,
                conversationId,
                content,
                requestId
            );

            await expect(async () => {
                for await (const _chunk of generator) {
                    // Consume the stream.
                }
            }).rejects.toMatchObject({
                message: "AI returned an empty response",
                statusCode: 502,
            });
        });

        it("should log embedding queue failures without failing the response", async () => {
            mocks.addEmbeddingJob
                .mockRejectedValueOnce(new Error("Queue unavailable"))
                .mockResolvedValueOnce(undefined);

            const chunks: string[] = [];

            for await (const chunk of streamChatMessage(
                userId,
                conversationId,
                content,
                requestId
            )) {
                chunks.push(chunk);
            }

            expect(chunks).toEqual(["Hello ", "from AI"]);
            expect(mocks.loggerError).toHaveBeenCalled();
        });

        it("should preserve the original user message when assistant persistence fails", async () => {
            mocks.messageCreate.mockRejectedValue(
                new Error("Database write failed")
            );

            const generator = streamChatMessage(
                userId,
                conversationId,
                content,
                requestId
            );

            await expect(async () => {
                for await (const _chunk of generator) {
                    // Consume the stream.
                }
            }).rejects.toThrow("Database write failed");
        });
    });

    // --------------------------------------------------
    // streamRegenerateChatMessage
    // --------------------------------------------------

    describe("streamRegenerateChatMessage", () => {
        const messageId = "assistant-message-id";

        function setupRegenerationMessages(
            role = "assistant",
            includeUserMessage = true
        ) {
            const previousUserMessage = {
                _id: {
                    toString: () => "previous-user-message-id",
                },
                role: "user",
                content: "Original question",
                createdAt: new Date("2026-01-01T10:00:00.000Z"),
            };

            const targetAssistantMessage = {
                _id: {
                    toString: () => messageId,
                },
                role,
                content: "Old assistant response",
                createdAt: new Date("2026-01-01T10:01:00.000Z"),
                save: vi.fn().mockResolvedValue(undefined),
            };

            // FIX: The service queries recent messages newest-first
            // (sort createdAt descending) and reverses them into
            // chronological order. The mock must therefore return the
            // newest message first, exactly like the database would.
            const recentMessages = includeUserMessage
                ? [targetAssistantMessage, previousUserMessage]
                : [targetAssistantMessage];

            mocks.messageFind
                .mockReturnValueOnce(createQuery(recentMessages))
                .mockReturnValue(createQuery([]));

            return {
                previousUserMessage,
                targetAssistantMessage,
            };
        }

        it("should regenerate the latest assistant response", async () => {
            const { targetAssistantMessage } =
                setupRegenerationMessages();

            const chunks: string[] = [];

            for await (const chunk of streamRegenerateChatMessage(
                userId,
                conversationId,
                messageId,
                requestId
            )) {
                chunks.push(chunk);
            }

            expect(chunks).toEqual(["Hello ", "from AI"]);

            expect(targetAssistantMessage.save).toHaveBeenCalled();

            expect(targetAssistantMessage.content).toBe(
                "Hello from AI"
            );

            expect(mocks.addEmbeddingJob).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId,
                    conversationId,
                    messageId,
                    role: "assistant",
                    content: "Hello from AI",
                    requestId,
                })
            );

            expect(mocks.conversationUpdateOne).toHaveBeenCalled();
        });

        it("should throw 404 when the conversation does not exist", async () => {
            mocks.conversationFindOne.mockReturnValue(
                createQuery(null)
            );

            const generator = streamRegenerateChatMessage(
                userId,
                conversationId,
                messageId,
                requestId
            );

            await expect(generator.next()).rejects.toMatchObject({
                message: "Conversation not found",
                statusCode: 404,
            });
        });

        it("should throw 404 when the assistant message does not exist", async () => {
            mocks.messageFind.mockReturnValue(
                createQuery([])
            );

            const generator = streamRegenerateChatMessage(
                userId,
                conversationId,
                messageId,
                requestId
            );

            await expect(generator.next()).rejects.toMatchObject({
                message: "Assistant message not found",
                statusCode: 404,
            });
        });

        it("should reject regeneration of a user message", async () => {
            setupRegenerationMessages("user");

            const generator = streamRegenerateChatMessage(
                userId,
                conversationId,
                messageId,
                requestId
            );

            await expect(generator.next()).rejects.toMatchObject({
                message: "Only assistant messages can be regenerated",
                statusCode: 400,
            });
        });

        it("should reject regeneration when the target is not the latest message", async () => {
            const { targetAssistantMessage } =
                setupRegenerationMessages();

            const laterMessage = {
                _id: {
                    toString: () => "later-message-id",
                },
                role: "user",
                content: "A later message",
            };

            mocks.messageFind.mockReset();

            // FIX: Newest message first, matching the database order.
            // After the service reverses the list, the later message
            // ends up last, so the target is correctly not the latest.
            mocks.messageFind
                .mockReturnValueOnce(
                    createQuery([
                        laterMessage,
                        targetAssistantMessage,
                    ])
                )
                .mockReturnValue(createQuery([]));

            const generator = streamRegenerateChatMessage(
                userId,
                conversationId,
                messageId,
                requestId
            );

            await expect(generator.next()).rejects.toMatchObject({
                message: "Only the latest assistant response can be regenerated",
                statusCode: 400,
            });
        });

        it("should reject regeneration when the original user message is missing", async () => {
            setupRegenerationMessages("assistant", false);

            const generator = streamRegenerateChatMessage(
                userId,
                conversationId,
                messageId,
                requestId
            );

            await expect(generator.next()).rejects.toMatchObject({
                message: "The original user message could not be found",
                statusCode: 400,
            });
        });

        it("should throw 502 when regenerated response is empty", async () => {
            setupRegenerationMessages();

            mocks.streamAiResponse.mockResolvedValue(
                createStream([
                    { content: "" },
                    { content: "   " },
                ])
            );

            const generator = streamRegenerateChatMessage(
                userId,
                conversationId,
                messageId,
                requestId
            );

            await expect(async () => {
                for await (const _chunk of generator) {
                    // Consume the stream.
                }
            }).rejects.toMatchObject({
                message: "AI returned an empty response",
                statusCode: 502,
            });
        });

        it("should not fail regeneration when embedding enqueue fails", async () => {
            const { targetAssistantMessage } =
                setupRegenerationMessages();

            mocks.addEmbeddingJob.mockRejectedValue(
                new Error("Embedding queue unavailable")
            );

            const chunks: string[] = [];

            for await (const chunk of streamRegenerateChatMessage(
                userId,
                conversationId,
                messageId,
                requestId
            )) {
                chunks.push(chunk);
            }

            expect(chunks).toEqual(["Hello ", "from AI"]);
            expect(targetAssistantMessage.save).toHaveBeenCalled();
            expect(mocks.loggerError).toHaveBeenCalled();
        });

        it("should pass the abort signal to regeneration streaming", async () => {
            setupRegenerationMessages();

            const controller = new AbortController();

            const generator = streamRegenerateChatMessage(
                userId,
                conversationId,
                messageId,
                requestId,
                controller.signal
            );

            const chunks: string[] = [];

            for await (const chunk of generator) {
                chunks.push(chunk);
            }

            expect(mocks.streamAiResponse).toHaveBeenCalledWith(
                expect.any(Array),
                controller.signal
            );

            expect(chunks.length).toBeGreaterThan(0);
        });
    });
});