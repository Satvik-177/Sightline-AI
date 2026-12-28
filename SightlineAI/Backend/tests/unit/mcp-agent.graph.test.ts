import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    generateAiResponse: vi.fn(),
    generateAiResponseWithTools: vi.fn(),
    getMcpTools: vi.fn(),
    graphInvoke: vi.fn(),
    toolNodeConstructor: vi.fn(),
    stateGraphConstructor: vi.fn(),
    loggerWarn: vi.fn(),
}));

vi.mock("@langchain/langgraph", () => ({
    StateGraph: class {
        addNode() {
            return this;
        }

        addEdge() {
            return this;
        }

        addConditionalEdges() {
            return this;
        }

        compile() {
            return {
                invoke: mocks.graphInvoke,
            };
        }
    },

    MessagesAnnotation: {},
    START: "__start__",
    END: "__end__",
}));

vi.mock("@langchain/langgraph/prebuilt", () => ({
    ToolNode: class {
        constructor(tools: unknown) {
            mocks.toolNodeConstructor(tools);
        }
    },

    toolsCondition: vi.fn(),
}));

vi.mock("../../src/services/ai.service.js", () => ({
    generateAiResponse: mocks.generateAiResponse,
    generateAiResponseWithTools: mocks.generateAiResponseWithTools,
}));

vi.mock("../../src/services/mcp.service.js", () => ({
    getMcpTools: mocks.getMcpTools,
}));

vi.mock("../../src/utils/logger.js", () => ({
    logger: {
        warn: mocks.loggerWarn,
    },
}));


describe("mcp-agent.graph", () => {

    let generateMcpAwareResponse: typeof import("../../src/services/mcp-agent.graph.js")["generateMcpAwareResponse"];

    const messages = [
        {
            content: "Explain LangGraph",
        },
    ] as never;


    beforeEach(async () => {
        vi.clearAllMocks();
        vi.resetModules();

        mocks.generateAiResponse.mockResolvedValue(
            "Normal AI response"
        );

        mocks.generateAiResponseWithTools.mockResolvedValue({
            content: "MCP generated response",
        });

        mocks.getMcpTools.mockResolvedValue([
            { name: "search_docs" },
        ]);

        mocks.graphInvoke.mockResolvedValue({
            messages: [
                {
                    content: "MCP generated response",
                },
            ],
        });

        const service = await import(
            "../../src/services/mcp-agent.graph.js"
        );

        generateMcpAwareResponse =
            service.generateMcpAwareResponse;
    });


    describe("generateMcpAwareResponse", () => {

        it("should return normal AI response when no MCP tools are available", async () => {
            mocks.getMcpTools.mockResolvedValue([]);

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("Normal AI response");

            expect(mocks.generateAiResponse).toHaveBeenCalledWith(
                messages
            );

            expect(mocks.graphInvoke).not.toHaveBeenCalled();
        });


        it("should execute MCP graph when tools are available", async () => {
            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("MCP generated response");

            expect(mocks.getMcpTools).toHaveBeenCalledTimes(1);
            expect(mocks.graphInvoke).toHaveBeenCalledTimes(1);
        });


        it("should pass messages and recursion limit to graph invocation", async () => {
            await generateMcpAwareResponse(messages);

            expect(mocks.graphInvoke).toHaveBeenCalledWith(
                { messages },
                { recursionLimit: 8 }
            );
        });


        it("should create ToolNode using discovered MCP tools", async () => {
            const tools = [
                { name: "search_docs" },
                { name: "fetch_docs" },
            ];

            mocks.getMcpTools.mockResolvedValue(tools);

            await generateMcpAwareResponse(messages);

            expect(mocks.toolNodeConstructor).toHaveBeenCalledWith(
                tools
            );
        });


        it("should reuse cached MCP tools and graph", async () => {
            await generateMcpAwareResponse(messages);
            await generateMcpAwareResponse(messages);

            expect(mocks.getMcpTools).toHaveBeenCalledTimes(1);
            expect(mocks.graphInvoke).toHaveBeenCalledTimes(2);
        });


        it("should fall back to normal AI when MCP tool discovery fails", async () => {
            mocks.getMcpTools.mockRejectedValue(
                new Error("MCP unavailable")
            );

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("Normal AI response");

            expect(mocks.loggerWarn).toHaveBeenCalled();
            expect(mocks.generateAiResponse).toHaveBeenCalledWith(
                messages
            );
        });


        it("should fall back to normal AI when graph invocation fails", async () => {
            mocks.graphInvoke.mockRejectedValue(
                new Error("Graph execution failed")
            );

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("Normal AI response");

            expect(mocks.loggerWarn).toHaveBeenCalled();
            expect(mocks.generateAiResponse).toHaveBeenCalledWith(
                messages
            );
        });


        it("should return extracted text from string content", async () => {
            mocks.graphInvoke.mockResolvedValue({
                messages: [
                    {
                        content: "  LangGraph response  ",
                    },
                ],
            });

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("LangGraph response");
        });


        it("should extract and combine text blocks from array content", async () => {
            mocks.graphInvoke.mockResolvedValue({
                messages: [
                    {
                        content: [
                            {
                                type: "text",
                                text: "LangGraph ",
                            },
                            {
                                type: "image",
                                image_url: "image-data",
                            },
                            {
                                type: "text",
                                text: "MCP response",
                            },
                        ],
                    },
                ],
            });

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("LangGraph MCP response");
        });


        it("should ignore invalid blocks in array content", async () => {
            mocks.graphInvoke.mockResolvedValue({
                messages: [
                    {
                        content: [
                            null,
                            "plain string",
                            {
                                type: "image",
                                image_url: "image-data",
                            },
                            {
                                type: "text",
                                text: "Valid response",
                            },
                            {
                                type: "text",
                                text: 123,
                            },
                        ],
                    },
                ],
            });

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("Valid response");
        });


        it("should fall back to normal AI when graph returns no messages", async () => {
            mocks.graphInvoke.mockResolvedValue({
                messages: [],
            });

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("Normal AI response");
            expect(mocks.loggerWarn).toHaveBeenCalled();
        });


        it("should fall back to normal AI when graph returns empty content", async () => {
            mocks.graphInvoke.mockResolvedValue({
                messages: [
                    {
                        content: "",
                    },
                ],
            });

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("Normal AI response");
            expect(mocks.loggerWarn).toHaveBeenCalled();
        });


        it("should fall back to normal AI when graph returns unsupported content", async () => {
            mocks.graphInvoke.mockResolvedValue({
                messages: [
                    {
                        content: {
                            response: "Unsupported format",
                        },
                    },
                ],
            });

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("Normal AI response");
        });


        it("should fall back to normal AI when extracted text contains only whitespace", async () => {
            mocks.graphInvoke.mockResolvedValue({
                messages: [
                    {
                        content: "   ",
                    },
                ],
            });

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("Normal AI response");
        });


        it("should return normal AI response when MCP tools are unavailable", async () => {
            mocks.getMcpTools.mockResolvedValue([]);

            mocks.generateAiResponse.mockResolvedValue(
                "Fallback response"
            );

            const result = await generateMcpAwareResponse(messages);

            expect(result).toBe("Fallback response");
        });

    });

});