
import { env } from "../config/env.js";
import { ChatGroq } from "@langchain/groq";
import type { BaseMessage } from "@langchain/core/messages";

const model = new ChatGroq({
    model: env.GROQ_MODEL,
    apiKey: env.GROQ_API_KEY,
    temperature: 0.7,
    maxTokens: 1024
});

export async function generateAiResponse(
    messages: BaseMessage[]
) {

    const response = await model.invoke(messages);

    if (typeof response.content === "string") {
        return response.content;
    }

    return response.content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("");
}
