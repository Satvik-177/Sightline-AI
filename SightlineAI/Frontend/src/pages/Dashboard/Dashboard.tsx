import { useCallback, useEffect, useState } from "react";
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

    const [error, setError] = useState("");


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


    // Create a new conversation.
    async function handleNewChat() {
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
        if (conversationId === activeConversationId) {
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


    const hasActiveConversation = Boolean(activeConversationId);


    return (
        <MainLayout
            conversations={conversations}
            activeConversationId={activeConversationId}
            conversationsLoading={conversationsLoading}
            creatingConversation={creatingConversation}
            onNewChat={handleNewChat}
            onSelectConversation={handleSelectConversation}
        >
            <ChatHeader />

            {/* Chat Content */}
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

                        </div>
                    </div>
                )}

                <ChatInput />

                <footer className="pb-5 text-center text-[11px] text-zinc-700">
                    Sightline AI · Built for intelligent conversations
                </footer>
            </div>
        </MainLayout>
    );
}

export default Dashboard;
