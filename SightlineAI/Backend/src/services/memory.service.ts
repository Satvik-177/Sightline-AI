
import { v5 as uuidv5 } from "uuid";

import { embeddings } from "./embedding.service.js";
import {
    qdrantClient,
    CONVERSATION_COLLECTION
} from "./qdrant.service.js";


const MESSAGE_NAMESPACE = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

const MEMORY_SEARCH_LIMIT = 5;
const MEMORY_SCORE_THRESHOLD = 0.65;


interface StoreMessageParams {
    userId: string;
    conversationId: string;
    messageId: string;
    role: "user" | "assistant";
    content: string;
    createdAt: Date;
}


interface RetrieveMemoryParams {
    userId: string;
    conversationId?: string;
    query: string;
    limit?: number;
}


let payloadIndexesPromise: Promise<void> | null = null;


async function ensurePayloadIndexes(): Promise<void> {

    if (!payloadIndexesPromise) {

        payloadIndexesPromise = (async () => {

            const collection = await qdrantClient.getCollection(
                CONVERSATION_COLLECTION
            );

            const payloadSchema = collection.payload_schema ?? {};

            const indexedFields = [
                "userId",
                "conversationId",
                "role"
            ];

            for (const field of indexedFields) {

                if (!Object.prototype.hasOwnProperty.call(payloadSchema, field)) {

                    await qdrantClient.createPayloadIndex(
                        CONVERSATION_COLLECTION,
                        {
                            field_name: field,
                            field_schema: "keyword",
                            wait: true
                        }
                    );
                }
            }

        })().catch((error) => {

            payloadIndexesPromise = null;
            throw error;

        });
    }

    await payloadIndexesPromise;
}


export async function storeMessageEmbedding(
    message: StoreMessageParams
) {

    await ensurePayloadIndexes();

    const pointId = uuidv5(
        `Sightline-message: ${message.messageId}`,
        MESSAGE_NAMESPACE
    );

    const vector = await embeddings.embedQuery(message.content);

    await qdrantClient.upsert(
        CONVERSATION_COLLECTION,
        {
            wait: true,
            points: [
                {
                    id: pointId,
                    vector,
                    payload: {
                        userId: message.userId,
                        conversationId: message.conversationId,
                        messageId: message.messageId,
                        role: message.role,
                        content: message.content,
                        createdAt: message.createdAt.toISOString()
                    }
                }
            ]
        }
    );

    return pointId;
}


export async function retrieveRelevantMemories(
    params: RetrieveMemoryParams
) {

    const {
        userId,
        conversationId,
        query,
        limit = MEMORY_SEARCH_LIMIT
    } = params;

    await ensurePayloadIndexes();

    const queryVector = await embeddings.embedQuery(query);

    const mustFilters: Array<{
        key: string;
        match: { value: string };
    }> = [
        {
            key: "userId",
            match: { value: userId }
        },
        {
            key: "role",
            match: { value: "user" }
        }
    ];

    if (conversationId) {

        mustFilters.push({
            key: "conversationId",
            match: { value: conversationId }
        });

    }

    const searchResult = await qdrantClient.query(
        CONVERSATION_COLLECTION,
        {
            query: queryVector,
            limit,
            score_threshold: MEMORY_SCORE_THRESHOLD,
            filter: {
                must: mustFilters
            },
            with_payload: true
        }
    );


    return searchResult.points.map((point) => {

        const payload = point.payload as Record<string, unknown>;

        return {
            messageId: String(payload.messageId ?? ""),
            conversationId: String(payload.conversationId ?? ""),
            role: "user" as const,
            content: String(payload.content ?? ""),
            score: point.score,
            createdAt: String(payload.createdAt ?? "")
        };

    }).filter((memory) => memory.content.length > 0);

}
