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