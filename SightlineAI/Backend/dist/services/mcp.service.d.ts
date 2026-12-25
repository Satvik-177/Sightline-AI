import { MCPAdapter } from "@langchain/mcp-adapters";
export type McpTools = Awaited<ReturnType<MCPAdapter["listTools"]>>;
export declare function getMcpTools(): Promise<McpTools>;
export declare function initializeMcpService(): Promise<void>;
export declare function closeMcpAdapter(): Promise<void>;
//# sourceMappingURL=mcp.service.d.ts.map