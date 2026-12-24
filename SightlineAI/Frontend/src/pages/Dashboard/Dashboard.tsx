
import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import MainLayout from "../../components/layout/MainLayout";
import ChatHeader from "../../components/chat/ChatHeader";
import WelcomeScreen from "../../components/chat/WelcomeScreen";
import ChatInput from "../../components/chat/ChatInput";

import {
    getConversations,
    createConversation,
    getConversationMessages,
    sendMessage,
    updateConversationTitle,
    removeConversation,
    type Conversation,
    type ChatMessage,
} from "../../services/conversation.service";

function Dashboard() {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [messages, setMessages] = useState<ChatMessage[]>([]);

    const [activeConversationId, setActiveConversationId] =
        useState<string | null>(null);

    const [conversationsLoading, setConversationsLoading] =
        useState(true);

    const [messagesLoading, setMessagesLoading] = useState(false);
    const [creatingConversation, setCreatingConversation] = useState(false);
    const [isSending, setIsSending] = useState(false);

    const [error, setError] = useState("");

    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Load conversations when Dashboard mounts.
    const loadConversations = useCallback(async () => {
        try {
            setConversationsLoading(true);
            setError("");

            const data = await getConversations();

            setConversations(data);
        } catch {
            setError("Unable to load your conversations.");
        } finally {
            setConversationsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadConversations();
    }, [loadConversations]);

    // Automatically scroll to the latest message.
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth",
        });
    }, [messages, isSending]);

    // Create a new conversation.
    async function handleNewChat() {
        if (isSending || creatingConversation) {
            return;
        }

        try {
            setCreatingConversation(true);
            setError("");

            const conversation = await createConversation();

            setConversations((previous) => [
                conversation,
                ...previous,
            ]);

            setActiveConversationId(conversation._id);
            setMessages([]);
        } catch {
            setError("Unable to create a new conversation.");
        } finally {
            setCreatingConversation(false);
        }
    }

    // Select a conversation and load its messages.
    async function handleSelectConversation(conversationId: string) {
        if (
            conversationId === activeConversationId ||
            isSending ||
            messagesLoading
        ) {
            return;
        }

        try {
            setActiveConversationId(conversationId);
            setMessages([]);
            setMessagesLoading(true);
            setError("");

            const conversationMessages =
                await getConversationMessages(conversationId);

            setMessages(conversationMessages);
        } catch {
            setError("Unable to load this conversation.");
        } finally {
            setMessagesLoading(false);
        }
    }

    // Send a message and receive the AI response.
    async function handleSendMessage(content: string): Promise<void> {
        let conversationId = activeConversationId;

        try {
            setError("");
            setIsSending(true);

            // Create a conversation automatically if none is active.
            if (!conversationId) {
                const conversation = await createConversation();

                conversationId = conversation._id;

                setConversations((previous) => [
                    conversation,
                    ...previous,
                ]);

                setActiveConversationId(conversationId);
            }

            // Display the user's message immediately.
            const temporaryId = `temp-${Date.now()}`;

            const optimisticMessage: ChatMessage = {
                _id: temporaryId,
                conversationId,
                role: "user",
                content,
                createdAt: new Date().toISOString(),
            };

            setMessages((previous) => [
                ...previous,
                optimisticMessage,
            ]);

            // Call the backend chat API.
            const response = await sendMessage(conversationId, content);

            if (
                !response ||
                !response.userMessage ||
                !response.assistantMessage
            ) {
                throw new Error("Invalid response received from chat API");
            }

            setMessages((previous) => [
                ...previous.filter(
                    (message) => message._id !== temporaryId
                ),
                response.userMessage,
                response.assistantMessage,
            ]);

            // Refresh sidebar conversation list.
            try {
                const updatedConversations = await getConversations();
                setConversations(updatedConversations);
            } catch {
                // The chat response is already received.
                // A sidebar refresh failure should not affect it.
            }
        } catch (error) {
            console.error("Chat request failed:", error);

            setError(
                "Unable to get a response from Sightline AI. Please try again."
            );

            // Remove the temporary message if the request failed.
            setMessages((previous) =>
                previous.filter(
                    (message) => !message._id.startsWith("temp-")
                )
            );
        } finally {
            setIsSending(false);
        }
    }

    // Rename a conversation and update the sidebar.
    async function handleRenameConversation(
        conversationId: string,
        title: string
    ): Promise<void> {
        setError("");

        try {
            const updatedConversation = await updateConversationTitle(
                conversationId,
                title
            );

            setConversations((previous) =>
                previous.map((conversation) =>
                    conversation._id === conversationId
                        ? updatedConversation
                        : conversation
                )
            );
        } catch (error) {
            console.error("Conversation rename failed:", error);
            throw error;
        }
    }

    // Delete a conversation and its messages.
    async function handleDeleteConversation(
        conversationId: string
    ): Promise<void> {
        const confirmed = window.confirm(
            "Are you sure you want to delete this conversation? This action cannot be undone."
        );

        if (!confirmed) {
            return;
        }

        setError("");

        try {
            await removeConversation(conversationId);

            setConversations((previous) =>
                previous.filter(
                    (conversation) => conversation._id !== conversationId
                )
            );

            // Reset the chat screen if the deleted conversation was active.
            if (activeConversationId === conversationId) {
                setActiveConversationId(null);
                setMessages([]);
                setMessagesLoading(false);
            }
        } catch (error) {
            console.error("Conversation deletion failed:", error);
            setError("Unable to delete this conversation. Please try again.");
            throw error;
        }
    }

    const hasActiveConversation = Boolean(activeConversationId);

    return (
        <MainLayout
            conversations={conversations}
            activeConversationId={activeConversationId}
            conversationsLoading={conversationsLoading}
            creatingConversation={creatingConversation}
            onNewChat={handleNewChat}
            onSelectConversation={handleSelectConversation}
            onRenameConversation={handleRenameConversation}
            onDeleteConversation={handleDeleteConversation}
        >
            <ChatHeader />

            <div className="flex min-h-0 flex-1 flex-col">

                {error && (
                    <div className="mx-auto mt-4 w-full max-w-3xl px-6">
                        <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                            {error}
                        </div>
                    </div>
                )}

                {!hasActiveConversation ? (
                    <WelcomeScreen />
                ) : (
                    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8">
                        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">

                            {messagesLoading ? (
                                <div className="space-y-5 py-4">
                                    <div className="ml-auto h-12 w-2/3 animate-pulse rounded-2xl bg-white/[0.06]" />
                                    <div className="h-20 w-3/4 animate-pulse rounded-2xl bg-white/[0.06]" />
                                    <div className="ml-auto h-12 w-1/2 animate-pulse rounded-2xl bg-white/[0.06]" />
                                </div>
                            ) : messages.length === 0 ? (
                                <div className="flex flex-1 items-center justify-center py-20 text-center">
                                    <div>
                                        <h2 className="text-lg font-medium text-zinc-300">
                                            Start a conversation
                                        </h2>

                                        <p className="mt-2 text-sm text-zinc-500">
                                            Send a message to begin chatting with Sightline AI.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                messages.map((message) => (
                                    <div
                                        key={message._id}
                                        className={`flex ${
                                            message.role === "user"
                                                ? "justify-end"
                                                : "justify-start"
                                        }`}
                                    >
                                        <div
                                            className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-7 ${
                                                message.role === "user"
                                                    ? "bg-violet-600/20 text-zinc-100"
                                                    : "text-zinc-300"
                                            }`}
                                        >
                                            <div className="prose prose-invert max-w-none break-words prose-pre:overflow-x-auto prose-pre:rounded-xl prose-pre:bg-[#18181b] prose-code:text-violet-300">
                                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                    {message.content}
                                                </ReactMarkdown>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}

                            {isSending && (
                                <div className="flex justify-start">
                                    <div className="rounded-2xl px-4 py-3 text-sm text-zinc-400">
                                        <span className="animate-pulse">
                                            Sightline AI is thinking...
                                        </span>
                                    </div>
                                </div>
                            )}

                            <div ref={messagesEndRef} />
                        </div>
                    </div>
                )}

                <ChatInput
                    onSend={handleSendMessage}
                    isLoading={isSending || messagesLoading}
                />

                <footer className="pb-5 text-center text-[11px] text-zinc-700">
                    Sightline AI · Built for intelligent conversations
                </footer>
            </div>
        </MainLayout>
    );
}

export default Dashboard;
