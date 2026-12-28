
import { MCPAdapter } from "@langchain/mcp-adapters";
import { logger } from "../utils/logger.js";

// Use the actual tool type returned by MCPAdapter.
export type McpTools = Awaited<
    ReturnType<MCPAdapter["listTools"]>
>;

const MCP_SERVERS_CONFIG = {
    servers: {
        langchainDocs: {
            url: "https://docs.langchain.com/mcp",
        },
    },
};

let adapter: MCPAdapter | null = null;
let toolsPromise: Promise<McpTools> | null = null;

export async function getMcpTools(): Promise<McpTools> {
    if (!adapter) {
        adapter = new MCPAdapter(MCP_SERVERS_CONFIG);
    }

    if (!toolsPromise) {
        toolsPromise = adapter
            .listTools()
            .then((tools) => {
                logger.info(
                    {
                        toolCount: tools.length,
                        tools: tools.map((t) => t.name),
                    },
                    "MCP tools discovered successfully"
                );

                return tools;
            })
            .catch((err) => {
                toolsPromise = null;

                logger.error(
                    { err },
                    "MCP tool discovery failed"
                );

                throw err;
            });
    }

    return toolsPromise;
}

export async function initializeMcpService(): Promise<void> {
    try {
        const tools = await getMcpTools();

        logger.info({
            toolCount: tools.length,
            toolNames: tools.map((t) => t.name),
        });
    } catch (err) {
        logger.warn(
            { err },
            "MCP initialization failed; normal AI responses remain available"
        );
    }
}

export async function closeMcpAdapter(): Promise<void> {
    if (!adapter) {
        return;
    }

    try {
        await adapter.close();

        logger.info(
            "MCP adapter connections closed"
        );
    } finally {
        adapter = null;
        toolsPromise = null;
    }
}
