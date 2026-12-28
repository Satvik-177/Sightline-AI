import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    adapterConstructor: vi.fn(),
    listTools: vi.fn(),
    close: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
}));

vi.mock("@langchain/mcp-adapters", () => ({
    MCPAdapter: class {
        constructor(config: unknown) {
            mocks.adapterConstructor(config);
        }

        listTools() {
            return mocks.listTools();
        }

        close() {
            return mocks.close();
        }
    },
}));

vi.mock("../../src/utils/logger.js", () => ({
    logger: {
        info: mocks.info,
        error: mocks.error,
        warn: mocks.warn,
    },
}));

describe("mcp.service", () => {
    let getMcpTools: typeof import("../../src/services/mcp.service.js")["getMcpTools"];
    let initializeMcpService: typeof import("../../src/services/mcp.service.js")["initializeMcpService"];
    let closeMcpAdapter: typeof import("../../src/services/mcp.service.js")["closeMcpAdapter"];

    beforeEach(async () => {
        vi.clearAllMocks();
        vi.resetModules();

        mocks.listTools.mockResolvedValue([
            { name: "search_docs" },
            { name: "fetch_docs" },
        ]);

        mocks.close.mockResolvedValue(undefined);

        const service = await import(
            "../../src/services/mcp.service.js"
        );

        getMcpTools = service.getMcpTools;
        initializeMcpService = service.initializeMcpService;
        closeMcpAdapter = service.closeMcpAdapter;
    });

    describe("getMcpTools", () => {
        it("should initialize the MCP adapter and discover tools", async () => {
            const tools = await getMcpTools();

            expect(tools).toEqual([
                { name: "search_docs" },
                { name: "fetch_docs" },
            ]);

            expect(mocks.adapterConstructor).toHaveBeenCalledTimes(1);
            expect(mocks.listTools).toHaveBeenCalledTimes(1);
        });

        it("should initialize the adapter with configured MCP servers", async () => {
            await getMcpTools();

            expect(mocks.adapterConstructor).toHaveBeenCalledWith({
                servers: {
                    langchainDocs: {
                        url: "https://docs.langchain.com/mcp",
                    },
                },
            });
        });

        it("should return cached tools without discovering them again", async () => {
            const firstResult = await getMcpTools();
            const secondResult = await getMcpTools();

            expect(firstResult).toBe(secondResult);

            expect(mocks.adapterConstructor).toHaveBeenCalledTimes(1);
            expect(mocks.listTools).toHaveBeenCalledTimes(1);
        });

        it("should log successfully discovered tools", async () => {
            await getMcpTools();

            expect(mocks.info).toHaveBeenCalledWith(
                {
                    toolCount: 2,
                    tools: ["search_docs", "fetch_docs"],
                },
                "MCP tools discovered successfully"
            );
        });

        it("should reset the cached promise when tool discovery fails", async () => {
            mocks.listTools.mockRejectedValueOnce(
                new Error("MCP discovery failed")
            );

            await expect(
                getMcpTools()
            ).rejects.toThrow("MCP discovery failed");

            expect(mocks.error).toHaveBeenCalledWith(
                {
                    err: expect.any(Error),
                },
                "MCP tool discovery failed"
            );
        });

        it("should retry tool discovery after a previous failure", async () => {
            mocks.listTools
                .mockRejectedValueOnce(
                    new Error("Temporary MCP failure")
                )
                .mockResolvedValueOnce([
                    { name: "search_docs" },
                ]);

            await expect(
                getMcpTools()
            ).rejects.toThrow("Temporary MCP failure");

            const tools = await getMcpTools();

            expect(tools).toEqual([
                { name: "search_docs" },
            ]);

            expect(mocks.adapterConstructor).toHaveBeenCalledTimes(1);
            expect(mocks.listTools).toHaveBeenCalledTimes(2);
        });
    });

    describe("initializeMcpService", () => {
        it("should initialize MCP service successfully", async () => {
            await expect(
                initializeMcpService()
            ).resolves.toBeUndefined();

            expect(mocks.listTools).toHaveBeenCalledTimes(1);
        });

        it("should log the discovered tool count and names", async () => {
            await initializeMcpService();

            expect(mocks.info).toHaveBeenCalledWith(
                {
                    toolCount: 2,
                    toolNames: ["search_docs", "fetch_docs"],
                }
            );
        });

        it("should not throw when MCP initialization fails", async () => {
            mocks.listTools.mockRejectedValue(
                new Error("MCP unavailable")
            );

            await expect(
                initializeMcpService()
            ).resolves.toBeUndefined();
        });

        it("should log a warning when MCP initialization fails", async () => {
            mocks.listTools.mockRejectedValue(
                new Error("MCP unavailable")
            );

            await initializeMcpService();

            expect(mocks.warn).toHaveBeenCalledWith(
                {
                    err: expect.any(Error),
                },
                "MCP initialization failed; normal AI responses remain available"
            );
        });
    });

    describe("closeMcpAdapter", () => {
        it("should close the MCP adapter when initialized", async () => {
            await getMcpTools();

            await closeMcpAdapter();

            expect(mocks.close).toHaveBeenCalledTimes(1);
        });

        it("should not throw when closing an uninitialized adapter", async () => {
            await expect(
                closeMcpAdapter()
            ).resolves.toBeUndefined();

            expect(mocks.close).not.toHaveBeenCalled();
        });

        it("should log when adapter connections are closed", async () => {
            await getMcpTools();

            await closeMcpAdapter();

            expect(mocks.info).toHaveBeenCalledWith(
                "MCP adapter connections closed"
            );
        });

        it("should create a fresh adapter after closing the previous adapter", async () => {
            await getMcpTools();

            await closeMcpAdapter();

            await getMcpTools();

            expect(mocks.adapterConstructor).toHaveBeenCalledTimes(2);
            expect(mocks.listTools).toHaveBeenCalledTimes(2);
            expect(mocks.close).toHaveBeenCalledTimes(1);
        });
    });
});
