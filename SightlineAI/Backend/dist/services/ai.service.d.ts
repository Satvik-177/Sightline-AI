import type { McpTools } from "./mcp.service.js";
import { type BaseMessage } from "@langchain/core/messages";
export declare function generateAiResponse(messages: BaseMessage[]): Promise<string>;
export declare function generateAiResponseWithTools(messages: BaseMessage[], tools: McpTools): Promise<import("@langchain/core/messages").AIMessageChunk<import("@langchain/core/messages").MessageStructure<import("@langchain/core/messages").MessageToolSet>>>;
export declare function streamAiResponse(messages: BaseMessage[], signal?: AbortSignal): Promise<import("@langchain/core/utils/stream").IterableReadableStream<import("@langchain/core/messages").AIMessageChunk<import("@langchain/core/messages").MessageStructure<import("@langchain/core/messages").MessageToolSet>>>>;
interface SummaryMessage {
    role: "user" | "assistant";
    content: string;
}
export declare function generateConversationSummary(existingSummary: string, messages: SummaryMessage[]): Promise<string>;
export {};
//# sourceMappingURL=ai.service.d.ts.map