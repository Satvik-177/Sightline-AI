
import type { BaseMessage } from "@langchain/core/messages";

import {
    HumanMessage,
    SystemMessage
} from "@langchain/core/messages";

import {
    Annotation,
    END,
    START,
    StateGraph
} from "@langchain/langgraph";

import { generateAiResponse } from "./ai.service.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";


type ChatIntent = "general" | "memory" | "conversation";

const MAX_GENERATION_ATTEMPTS = 2;


// Extract the latest user query from conversation messages.
function getLatestUserQuery(messages: BaseMessage[]): string {

    const latestUserMessage = [...messages]
        .reverse()
        .find((message) => message instanceof HumanMessage);

    if (!latestUserMessage) {
        throw new AppError("User message not found", 400);
    }

    const content = latestUserMessage.content;

    if (typeof content === "string") {
        return content;
    }

    if (Array.isArray(content)) {
        return content
            .filter(
                (block) =>
                    typeof block === "object" &&
                    block !== null &&
                    "type" in block &&
                    block.type === "text" &&
                    "text" in block
            )
            .map((block) => String(block.text))
            .join("");
    }

    return "";
}


// LangGraph state definition.
const ChatWorkflowState = Annotation.Root({

    messages: Annotation<BaseMessage[]>(),

    requestId: Annotation<string>(),

    // NEW: Stores the classified user intent.
    intent: Annotation<ChatIntent>({
        value: (_current, update) => update,
        default: () => "general"
    }),

    response: Annotation<string>({
        value: (_current, update) => update,
        default: () => ""
    }),

    generationAttempts: Annotation<number>({
        value: (_current, update) => update,
        default: () => 0
    }),

    isValid: Annotation<boolean>({
        value: (_current, update) => update,
        default: () => false
    })
});


// Node 1: Classify the user's intent.
async function classifyIntentNode(
    state: typeof ChatWorkflowState.State
) {

    const userQuery = getLatestUserQuery(state.messages);

    try {

        const classification = await generateAiResponse([

            new SystemMessage(
                `You are an intent classification system.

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
- Allowed outputs: general, memory, conversation.`
            ),

            new HumanMessage(userQuery)

        ]);

        const normalizedIntent = classification
            .trim()
            .toLowerCase()
            .replace(/[^a-z]/g, "");

        const validIntent: ChatIntent =
            normalizedIntent === "memory" ||
            normalizedIntent === "conversation"
                ? normalizedIntent
                : "general";

        logger.info(
            {
                requestId: state.requestId,
                intent: validIntent
            },
            "User intent classified"
        );

        return {
            intent: validIntent
        };

    } catch (error) {

        logger.warn(
            {
                err: error,
                requestId: state.requestId
            },
            "Intent classification failed; using general intent"
        );

        return {
            intent: "general" as ChatIntent
        };
    }
}


// Node 2A: Handle general questions.
function generalIntentNode(
    state: typeof ChatWorkflowState.State
) {

    return {
        messages: [
            ...state.messages,
            new SystemMessage(
                "Answer the user's question clearly and directly. " +
                "Use relevant context when necessary."
            )
        ]
    };
}


// Node 2B: Handle memory-related questions.
function memoryIntentNode(
    state: typeof ChatWorkflowState.State
) {

    return {
        messages: [
            ...state.messages,
            new SystemMessage(
                "The user is asking about previously shared information. " +
                "Use the available conversation context and retrieved memories. " +
                "Do not invent personal facts. If the information is unavailable, " +
                "clearly say that you do not have enough information."
            )
        ]
    };
}


// Node 2C: Handle conversation-related questions.
function conversationIntentNode(
    state: typeof ChatWorkflowState.State
) {

    return {
        messages: [
            ...state.messages,
            new SystemMessage(
                "The user is asking about the current conversation. " +
                "Use the available conversation history and summary. " +
                "Preserve important details and do not invent previous discussions."
            )
        ]
    };
}


// Node 3: Generate the AI response.
async function generateResponseNode(
    state: typeof ChatWorkflowState.State
) {

    const attempt = state.generationAttempts + 1;

    logger.info(
        {
            requestId: state.requestId,
            intent: state.intent,
            attempt,
            maxAttempts: MAX_GENERATION_ATTEMPTS
        },
        "LangGraph response generation started"
    );

    const messages = attempt === 1
        ? state.messages
        : [
            ...state.messages,
            new HumanMessage(
                "Your previous response was empty. " +
                "Please provide a complete answer to the original question."
            )
        ];

    const response = await generateAiResponse(messages);

    logger.info(
        {
            requestId: state.requestId,
            attempt,
            responseLength: response.length
        },
        "LangGraph response generation completed"
    );

    return {
        response,
        generationAttempts: attempt
    };
}


// Node 4: Evaluate the generated response.
function evaluateResponseNode(
    state: typeof ChatWorkflowState.State
) {

    const isValid = state.response.trim().length > 0;

    logger.info(
        {
            requestId: state.requestId,
            attempt: state.generationAttempts,
            isValid
        },
        "LangGraph response evaluation completed"
    );

    return {
        isValid
    };
}


// Route according to classified intent.
function routeByIntent(
    state: typeof ChatWorkflowState.State
): ChatIntent {

    return state.intent;
}


// Route according to response evaluation.
function routeAfterEvaluation(
    state: typeof ChatWorkflowState.State
): "retry" | "finish" {

    if (state.isValid) {
        return "finish";
    }

    if (state.generationAttempts < MAX_GENERATION_ATTEMPTS) {
        return "retry";
    }

    return "finish";
}


// Construct and compile the LangGraph workflow.
const chatWorkflow = new StateGraph(ChatWorkflowState)

    .addNode("classify_intent", classifyIntentNode)

    .addNode("general_intent", generalIntentNode)
    .addNode("memory_intent", memoryIntentNode)
    .addNode("conversation_intent", conversationIntentNode)

    .addNode("generate_response", generateResponseNode)
    .addNode("evaluate_response", evaluateResponseNode)

    .addEdge(START, "classify_intent")

    .addConditionalEdges(
        "classify_intent",
        routeByIntent,
        {
            general: "general_intent",
            memory: "memory_intent",
            conversation: "conversation_intent"
        }
    )

    .addEdge("general_intent", "generate_response")
    .addEdge("memory_intent", "generate_response")
    .addEdge("conversation_intent", "generate_response")

    .addEdge("generate_response", "evaluate_response")

    .addConditionalEdges(
        "evaluate_response",
        routeAfterEvaluation,
        {
            retry: "generate_response",
            finish: END
        }
    )

    .compile();


// Public workflow function.
export async function runChatWorkflow(
    messages: BaseMessage[],
    requestId: string
): Promise<string> {

    const result = await chatWorkflow.invoke({
        messages,
        requestId
    });

    if (!result.isValid || !result.response.trim()) {

        logger.error(
            {
                requestId,
                intent: result.intent,
                attempts: result.generationAttempts
            },
            "LangGraph could not generate a valid response"
        );

        throw new AppError(
            "AI could not generate a valid response",
            502
        );
    }

    return result.response;
}
