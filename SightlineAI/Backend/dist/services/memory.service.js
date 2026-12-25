import { v5 as uuidv5 } from "uuid";
import { embeddings } from "./embedding.service.js";
import { qdrantClient, CONVERSATION_COLLECTION } from "./qdrant.service.js";
const MESSAGE_NAMESPACE = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";
const MEMORY_SEARCH_LIMIT = 5;
const MEMORY_SCORE_THRESHOLD = 0.65;
const MEMORY_LIST_LIMIT = 50;
let payloadIndexesPromise = null;
async function ensurePayloadIndexes() {
    if (!payloadIndexesPromise) {
        payloadIndexesPromise = (async () => {
            const collection = await qdrantClient.getCollection(CONVERSATION_COLLECTION);
            const payloadSchema = collection.payload_schema ?? {};
            const indexedFields = [
                "userId",
                "conversationId",
                "messageId",
                "role"
            ];
            for (const field of indexedFields) {
                if (!Object.prototype.hasOwnProperty.call(payloadSchema, field)) {
                    await qdrantClient.createPayloadIndex(CONVERSATION_COLLECTION, {
                        field_name: field,
                        field_schema: "keyword",
                        wait: true
                    });
                }
            }
        })().catch((error) => {
            payloadIndexesPromise = null;
            throw error;
        });
    }
    await payloadIndexesPromise;
}
export async function storeMessageEmbedding(message) {
    await ensurePayloadIndexes();
    const pointId = uuidv5(`Sightline-message: ${message.messageId}`, MESSAGE_NAMESPACE);
    const vector = await embeddings.embedQuery(message.content);
    await qdrantClient.upsert(CONVERSATION_COLLECTION, {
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
    });
    return pointId;
}
export async function retrieveRelevantMemories(params) {
    const { userId, conversationId, query, limit = MEMORY_SEARCH_LIMIT } = params;
    await ensurePayloadIndexes();
    const queryVector = await embeddings.embedQuery(query);
    const mustFilters = [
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
    const searchResult = await qdrantClient.query(CONVERSATION_COLLECTION, {
        query: queryVector,
        limit,
        score_threshold: MEMORY_SCORE_THRESHOLD,
        filter: {
            must: mustFilters
        },
        with_payload: true
    });
    return searchResult.points.map((point) => {
        const payload = point.payload;
        return {
            messageId: String(payload.messageId ?? ""),
            conversationId: String(payload.conversationId ?? ""),
            role: "user",
            content: String(payload.content ?? ""),
            score: point.score,
            createdAt: String(payload.createdAt ?? "")
        };
    }).filter((memory) => memory.content.length > 0);
}
export async function getUserMemories(params) {
    const { userId, cursor, limit = MEMORY_LIST_LIMIT } = params;
    await ensurePayloadIndexes();
    const safeLimit = Math.min(Math.max(1, limit), 100);
    const result = await qdrantClient.scroll(CONVERSATION_COLLECTION, {
        limit: safeLimit,
        ...(cursor ? { offset: cursor } : {}),
        with_payload: true,
        with_vector: false,
        filter: {
            must: [
                {
                    key: "userId",
                    match: { value: userId }
                },
                {
                    key: "role",
                    match: { value: "user" }
                }
            ]
        }
    });
    const memories = result.points.map((point) => {
        const payload = point.payload;
        return {
            id: String(point.id),
            messageId: String(payload.messageId ?? ""),
            conversationId: String(payload.conversationId ?? ""),
            content: String(payload.content ?? ""),
            createdAt: String(payload.createdAt ?? "")
        };
    }).filter((memory) => {
        return memory.messageId.length > 0 && memory.content.length > 0;
    });
    memories.sort((a, b) => {
        return new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime();
    });
    return {
        memories,
        nextCursor: result.next_page_offset
            ? String(result.next_page_offset)
            : null
    };
}
export async function deleteUserMemory(params) {
    const { userId, messageId } = params;
    await ensurePayloadIndexes();
    await qdrantClient.delete(CONVERSATION_COLLECTION, {
        wait: true,
        filter: {
            must: [
                {
                    key: "userId",
                    match: { value: userId }
                },
                {
                    key: "messageId",
                    match: { value: messageId }
                },
                {
                    key: "role",
                    match: { value: "user" }
                }
            ]
        }
    });
}
//# sourceMappingURL=memory.service.js.map