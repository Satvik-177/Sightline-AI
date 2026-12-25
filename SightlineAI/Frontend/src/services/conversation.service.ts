import api from "./api";

export interface Conversation {
    _id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
}

export interface ChatMessage {
    _id: string;
    conversationId: string;
    role: "user" | "assistant";
    content: string;
    createdAt: string;
}

interface ApiResponse<T> {
    success: boolean;
    data: T;
}

interface SendMessageResponse {
    userMessage: ChatMessage;
    assistantMessage: ChatMessage;
}

export async function getConversations(): Promise<Conversation[]> {
    const response = await api.get<ApiResponse<Conversation[]>>(
        "/conversations"
    );

    return response.data.data;
}

export async function createConversation(): Promise<Conversation> {
    const response = await api.post<ApiResponse<Conversation>>(
        "/conversations"
    );

    return response.data.data;
}

export async function getConversationMessages(
    conversationId: string
): Promise<ChatMessage[]> {
    const response = await api.get<ApiResponse<ChatMessage[]>>(
        `/conversations/${conversationId}/messages`
    );

    return response.data.data;
}

// Normal non-streaming message endpoint.
export async function sendMessage(
    conversationId: string,
    content: string
): Promise<SendMessageResponse> {
    const response = await api.post<SendMessageResponse>(
        `/conversations/${conversationId}/messages`,
        { content }
    );

    return response.data;
}

// Shared SSE reader for normal streaming and regeneration.
async function consumeMessageStream(
    response: { data: ReadableStream<Uint8Array> },
    onChunk: (chunk: string) => void
): Promise<void> {
    const reader = response.data.getReader();
    const decoder = new TextDecoder();

    let buffer = "";
    let streamCompleted = false;

    function processEvent(eventBlock: string): void {
        let eventName = "";
        const dataLines: string[] = [];

        const lines = eventBlock.split(/\r?\n/);

        for (const line of lines) {
            if (line.startsWith("event:")) {
                eventName = line.slice(6).trim();
            }

            if (line.startsWith("data:")) {
                dataLines.push(line.slice(5).trim());
            }
        }

        if (!eventName || dataLines.length === 0) {
            return;
        }

        const eventData = JSON.parse(dataLines.join("\n"));

        if (eventName === "chunk") {
            if (typeof eventData.content === "string") {
                onChunk(eventData.content);
            }

            return;
        }

        if (eventName === "done") {
            streamCompleted = true;
            return;
        }

        if (eventName === "error") {
            throw new Error(
                eventData.message || "Streaming failed"
            );
        }
    }

    try {
        while (true) {
            const { value, done } = await reader.read();

            if (done) {
                break;
            }

            buffer += decoder.decode(value, { stream: true });

            const eventBlocks = buffer.split(/\r?\n\r?\n/);

            buffer = eventBlocks.pop() ?? "";

            for (const eventBlock of eventBlocks) {
                processEvent(eventBlock);
            }
        }

        buffer += decoder.decode();

        if (buffer.trim()) {
            processEvent(buffer);
        }

        if (!streamCompleted) {
            throw new Error("Streaming ended unexpectedly");
        }
    } finally {
        reader.releaseLock();
    }
}

// Stream a new assistant response.
export async function streamMessage(
    conversationId: string,
    content: string,
    onChunk: (chunk: string) => void,
    signal?: AbortSignal
): Promise<void> {
    const response = await api.post<ReadableStream<Uint8Array>>(
        `/conversations/${conversationId}/messages/stream`,
        { content },
        {
            adapter: "fetch",
            responseType: "stream",
            signal,
        }
    );

    await consumeMessageStream(response, onChunk);
}

// Regenerate an existing assistant response without creating
// another user message or assistant message.
export async function regenerateMessage(
    conversationId: string,
    messageId: string,
    onChunk: (chunk: string) => void,
    signal?: AbortSignal
): Promise<void> {
    const response = await api.post<ReadableStream<Uint8Array>>(
        `/conversations/${conversationId}/messages/${messageId}/regenerate/stream`,
        {},
        {
            adapter: "fetch",
            responseType: "stream",
            signal,
        }
    );

    await consumeMessageStream(response, onChunk);
}

// Prepare a user message for editing.
// The backend removes the selected message and all messages after it.
export async function prepareMessageEdit(
    conversationId: string,
    messageId: string
): Promise<void> {
    await api.delete(
        `/conversations/${conversationId}/messages/${messageId}`
    );
}

// Rename conversation.
export async function updateConversationTitle(
    conversationId: string,
    title: string
): Promise<Conversation> {
    const response = await api.patch<ApiResponse<Conversation>>(
        `/conversations/${conversationId}`,
        { title }
    );

    return response.data.data;
}

// Delete conversation.
export async function removeConversation(
    conversationId: string
): Promise<void> {
    await api.delete(`/conversations/${conversationId}`);
}