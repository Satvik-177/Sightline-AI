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

// Fetch all conversations belonging to the logged-in user.
export async function getConversations(): Promise<Conversation[]> {
    const response = await api.get<ApiResponse<Conversation[]>>(
        "/conversations"
    );

    return response.data.data;
}

// Create a new conversation.
export async function createConversation(): Promise<Conversation> {
    const response = await api.post<ApiResponse<Conversation>>(
        "/conversations"
    );

    return response.data.data;
}

// Fetch messages of a particular conversation.
export async function getConversationMessages(
    conversationId: string
): Promise<ChatMessage[]> {
    const response = await api.get<ApiResponse<ChatMessage[]>>(
        `/conversations/${conversationId}/messages`
    );

    return response.data.data;
}

// Send a message and receive the AI response.
export async function sendMessage(
    conversationId: string,
    content: string
): Promise<SendMessageResponse> {
    const response = await api.post<ApiResponse<SendMessageResponse>>(
        `/conversations/${conversationId}/messages`,
        { content }
    );

    return response.data.data;
}
