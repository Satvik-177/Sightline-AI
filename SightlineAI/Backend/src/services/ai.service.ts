
import { env } from "../config/env.js";
import { ChatGroq } from "@langchain/groq";
import type { McpTools } from "./mcp.service.js";
import {
    HumanMessage,
    SystemMessage,
    type BaseMessage
} from "@langchain/core/messages";


const model = new ChatGroq({
    model: env.GROQ_MODEL,
    apiKey: env.GROQ_API_KEY,
    temperature: 0.7,
    maxTokens: 1024
});


function extractText(content: unknown): string {

    if (typeof content === "string") {
        return content;
    }

    if (Array.isArray(content)) {
        return content
            .filter((block) => block.type === "text")
            .map((block) => block.text)
            .join("");
    }

    return "";
}


export async function generateAiResponse(
    messages: BaseMessage[]
) {

    const response = await model.invoke(messages);

    return extractText(response.content);
}


// Invoke Groq with MCP tools bound to the model.
export async function generateAiResponseWithTools(
    messages: BaseMessage[],
    tools: McpTools
) {

    const modelWithTools = model.bindTools(tools);

    return modelWithTools.invoke(messages);

}


// Streaming AI response with cancellation support.
export async function streamAiResponse(
    messages: BaseMessage[],
    signal?: AbortSignal
) {

    return model.stream(
        messages,
        signal ? { signal } : undefined
    );

}


interface SummaryMessage {
    role: "user" | "assistant";
    content: string;
}


export async function generateConversationSummary(
    existingSummary: string,
    messages: SummaryMessage[]
): Promise<string> {

    const conversationTranscript = messages.map((message) => {
        const role = message.role === "user" ? "User" : "Assistant";

        return `${role}: ${message.content}`;
    }).join("\n");


    const response = await model.invoke([

        new SystemMessage(
            `You are a conversation summarization assistant.

Your task is to maintain a concise and accurate summary of a conversation.

Follow these rules:
- Preserve important user information, preferences, goals and decisions.
- Preserve important technical details and project context.
- Include unresolved questions or ongoing tasks when relevant.
- Incorporate new messages into the existing summary.
- Remove outdated or contradicted information when newer messages correct it.
- Do not invent facts or make assumptions.
- Focus on information that will help the assistant respond in future messages.
- Keep the summary concise and easy to understand.
- Return only the updated summary, without explanations.`
        ),

        new HumanMessage(
            `Existing conversation summary:

${existingSummary || "No previous summary exists."}

New conversation messages:

${conversationTranscript}

Create the updated conversation summary.`
        )

    ]);

    const summary = extractText(response.content).trim();

    if (!summary) {
        throw new Error("AI generated an empty conversation summary.");
    }

    return summary;
}
