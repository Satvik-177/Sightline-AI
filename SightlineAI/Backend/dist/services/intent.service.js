import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { generateAiResponse } from "./ai.service.js";
export async function classifyChatIntent(userQuery) {
    try {
        const classification = await generateAiResponse([
            new SystemMessage(`You are an intent classification system.

Classify the user's latest query into exactly one category:

general:
For ordinary questions, explanations, coding help,
technical questions and general knowledge.

memory:
When the user asks about their previously shared personal
information, preferences, goals, experiences or facts.

conversation:
When the user asks to summarize, explain, review or
continue the discussion in the current conversation.

Rules:
- Select only one category.
- Return only one word.
- Allowed outputs: general, memory, conversation.`),
            new HumanMessage(userQuery)
        ]);
        const normalizedIntent = classification
            .trim()
            .toLowerCase()
            .replace(/[^a-z]/g, "");
        const intent = normalizedIntent === "memory" ||
            normalizedIntent === "conversation"
            ? normalizedIntent
            : "general";
        return {
            intent,
            failed: false
        };
    }
    catch {
        return {
            intent: "general",
            failed: true
        };
    }
}
//# sourceMappingURL=intent.service.js.map