import { QdrantClient } from "@qdrant/js-client-rest";
import { env } from "../config/env.js";
import { embeddings } from "./embedding.service.js";

export const qdrantClient = new QdrantClient({
    url: env.QDRANT_URL,
    apiKey: env.QDRANT_API_KEY,
});

export const CONVERSATION_COLLECTION = "sightline_conversations";

export async function initializeQdrant() {
    const testVector = await embeddings.embedQuery(
        "sightline-ai-dimension-check"
    );

    const vectorSize = testVector.length;
    if (!vectorSize) {
        throw new Error("Embedding service returned an empty vector.");
    }

    const { exists } = await qdrantClient.collectionExists(
        CONVERSATION_COLLECTION
    );

    if (!exists) {
        await qdrantClient.createCollection(
            CONVERSATION_COLLECTION,
            {
                vectors: {
                    size: vectorSize,
                    distance: "Cosine",
                },
            }
        );

        console.log(`Qdrant collection created. Vector size: ${vectorSize}`);
    }

    const collection = await qdrantClient.getCollection(
        CONVERSATION_COLLECTION
    );

    const vectorConfig = collection.config.params.vectors;

    // Narrow out undefined, arrays, and named-vector maps so "size" is safe to check
    const singleVectorConfig =
        vectorConfig && typeof vectorConfig === "object" && "size" in vectorConfig
            ? vectorConfig
            : undefined;

    if (!singleVectorConfig || singleVectorConfig.size !== vectorSize) {
        throw new Error(
            `Qdrant vector dimension mismatch. Expected ${vectorSize}.`
        );
    }
}