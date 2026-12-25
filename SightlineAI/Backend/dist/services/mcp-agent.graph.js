import { StateGraph, MessagesAnnotation, START, END } from "@langchain/langgraph";
import { ToolNode, toolsCondition } from "@langchain/langgraph/prebuilt";
import { generateAiResponse, generateAiResponseWithTools } from "./ai.service.js";
import { getMcpTools } from "./mcp.service.js";
import { logger } from "../utils/logger.js";
function extractResponseText(content) {
    if (typeof content === "string") {
        return content;
    }
    if (Array.isArray(content)) {
        return content
            .filter((block) => typeof block === "object" &&
            block !== null &&
            "type" in block &&
            block.type === "text" &&
            "text" in block &&
            typeof block.text === "string")
            .map((block) => block.text)
            .join("");
    }
    return "";
}
// Create the MCP tool-calling workflow.
function createMcpAgentGraph(tools) {
    const agentNode = async (state) => {
        const response = await generateAiResponseWithTools(state.messages, tools);
        return {
            messages: [response]
        };
    };
    const toolNode = new ToolNode(tools);
    return new StateGraph(MessagesAnnotation)
        .addNode("agent", agentNode)
        .addNode("tools", toolNode)
        .addEdge(START, "agent")
        .addConditionalEdges("agent", toolsCondition, ["tools", END])
        .addEdge("tools", "agent")
        .compile();
}
let cachedTools;
let cachedGraph;
// Generate a response with MCP tool support.
export async function generateMcpAwareResponse(messages) {
    try {
        if (!cachedTools) {
            cachedTools = await getMcpTools();
        }
        // Fall back to normal AI when no MCP tools are available.
        if (cachedTools.length === 0) {
            return await generateAiResponse(messages);
        }
        if (!cachedGraph) {
            cachedGraph = createMcpAgentGraph(cachedTools);
        }
        const result = await cachedGraph.invoke({ messages }, { recursionLimit: 8 });
        const lastMessage = result.messages.at(-1);
        if (!lastMessage) {
            throw new Error("MCP agent returned no messages.");
        }
        const response = extractResponseText(lastMessage.content).trim();
        if (!response) {
            throw new Error("MCP agent returned an empty response.");
        }
        return response;
    }
    catch (error) {
        logger.warn({ err: error }, "MCP agent failed; falling back to normal AI response");
        // Keep normal chatbot responses available if MCP is unavailable.
        return generateAiResponse(messages);
    }
}
//# sourceMappingURL=mcp-agent.graph.js.map