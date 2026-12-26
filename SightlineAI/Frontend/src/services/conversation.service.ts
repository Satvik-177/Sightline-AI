
import api from "./api";

export interface Conversation {
    _id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
}

export interface MessageAttachment {
    fileId?: string;
    filename: string;
    mimeType: string;
    size: number;
}

export interface ChatMessage {
    _id: string;
    conversationId: string;
    role: "user" | "assistant";
    content: string;
    createdAt: string;
    attachment?: MessageAttachment;
}

export interface Memory {
    id: string;
    messageId: string;
    conversationId: string;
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

interface MemoriesResponse {
    success: boolean;
    results: number;
    data: Memory[];
    nextCursor: string | null;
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

// Upload an image with a question.
export async function sendImageMessage(
    conversationId: string,
    image: File,
    question: string,
    signal?: AbortSignal
): Promise<SendMessageResponse> {
    const formData = new FormData();

    formData.append("question", question);
    formData.append("image", image);

    try {
        const response = await api.post<SendMessageResponse>(
            `/conversations/${conversationId}/messages/image`,
            formData,
            {
                headers: {
                    "Content-Type": "multipart/form-data"
                },
                signal
            }
        );

        return response.data;
    } catch (error: any) {
        console.error(
            "IMAGE UPLOAD SERVER RESPONSE:",
            error.response?.data
        );

        console.error(
            "IMAGE UPLOAD STATUS:",
            error.response?.status
        );

        throw error;
    }
}

// Upload a PDF or DOCX document with a question.
export async function sendDocumentMessage(
    conversationId: string,
    document: File,
    question: string,
    signal?: AbortSignal
): Promise<SendMessageResponse> {
    const formData = new FormData();

    formData.append("question", question);
    formData.append("document", document);

    const response = await api.post<SendMessageResponse>(
        `/conversations/${conversationId}/messages/document`,
        formData,
        {
            headers: {
                "Content-Type": "multipart/form-data"
            },
            signal
        }
    );

    return response.data;
}

// Download an uploaded PDF or DOCX document.
export async function downloadMessageDocument(
    conversationId: string,
    messageId: string,
    fallbackFilename: string
): Promise<void> {
    const response = await api.get(
        `/conversations/${conversationId}/messages/${messageId}/document`,
        {
            responseType: "blob"
        }
    );

    let filename = fallbackFilename;

    const contentDisposition =
        response.headers["content-disposition"];

    if (typeof contentDisposition === "string") {
        const encodedFilename = contentDisposition.match(
            /filename\*=UTF-8''([^;]+)/i
        );

        const regularFilename = contentDisposition.match(
            /filename="?([^";]+)"?/i
        );

        if (encodedFilename?.[1]) {
            try {
                filename = decodeURIComponent(encodedFilename[1]);
            } catch {
                filename = fallbackFilename;
            }
        } else if (regularFilename?.[1]) {
            filename = regularFilename[1];
        }
    }

    const blobUrl = URL.createObjectURL(response.data);

    const downloadLink = document.createElement("a");

    downloadLink.href = blobUrl;
    downloadLink.download = filename;

    document.body.appendChild(downloadLink);

    downloadLink.click();

    downloadLink.remove();

    // Give the browser time to start the download before releasing the Blob URL.
    window.setTimeout(() => {
        URL.revokeObjectURL(blobUrl);
    }, 1000);
}

// Stream assistant response using Server-Sent Events.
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

// Stream a regenerated assistant response.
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

    const reader = response.data.getReader();
    const decoder = new TextDecoder();

    let buffer = "";
    let streamCompleted = false;

    function processEvent(eventBlock: string): void {
        let eventName = "";
        const dataLines: string[] = [];

        for (const line of eventBlock.split(/\r?\n/)) {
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
                eventData.message || "Regeneration failed"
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

// Prepare a user message for editing.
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

// Fetch the authenticated user's memories.
export async function getUserMemories(
    cursor?: string,
    limit = 50
): Promise<MemoriesResponse> {
    const response = await api.get<MemoriesResponse>(
        "/conversations/memories",
        {
            params: {
                limit,
                ...(cursor ? { cursor } : {})
            }
        }
    );

    return response.data;
}

// Delete a stored memory.
export async function removeUserMemory(
    messageId: string
): Promise<void> {
    await api.delete(
        `/conversations/memories/${encodeURIComponent(messageId)}`
    );
}
