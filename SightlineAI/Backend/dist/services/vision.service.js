import { ChatGroq } from "@langchain/groq";
import { HumanMessage } from "@langchain/core/messages";
import { env } from "../config/env.js";
const visionModel = new ChatGroq({
    model: "qwen/qwen3.8-27b",
    apiKey: env.GROQ_API_KEY,
    temperature: 0.2,
    maxTokens: 1024
});
export async function analyzeImage(imageDataUrl, question) {
    const response = await visionModel.invoke([
        new HumanMessage({
            content: [
                { type: "text", text: question },
                { type: "image_url", image_url: { url: imageDataUrl } }
            ]
        })
    ]);
    if (typeof response.content === "string") {
        return response.content.trim();
    }
    if (Array.isArray(response.content)) {
        return response.content
            .filter((block) => typeof block === "object" &&
            block !== null &&
            "type" in block &&
            block.type === "text" &&
            "text" in block)
            .map((block) => String(block.text))
            .join("")
            .trim();
    }
    return "";
}
//# sourceMappingURL=vision.service.js.map