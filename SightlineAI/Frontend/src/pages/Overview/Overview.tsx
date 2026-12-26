
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import MainLayout from "../../components/layout/MainLayout";

import {
    getConversations,
    createConversation,
    updateConversationTitle,
    removeConversation,
    type Conversation,
} from "../../services/conversation.service";

function Overview() {
    const navigate = useNavigate();

    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [creatingConversation, setCreatingConversation] = useState(false);

    const loadConversations = useCallback(async () => {
        try {
            setLoading(true);
            setLoadError("");

            const data = await getConversations();
            setConversations(data);
        } catch (error) {
            console.error("Overview loading failed:", error);
            setLoadError("Unable to load your conversations.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadConversations();
    }, [loadConversations]);

    async function handleNewChat() {
        if (creatingConversation) {
            return;
        }

        try {
            setCreatingConversation(true);

            const conversation = await createConversation();

            navigate("/", {
                state: {
                    openConversationId: conversation._id,
                },
            });
        } catch (error) {
            console.error("Conversation creation failed:", error);
            window.alert("Unable to create a new conversation.");
        } finally {
            setCreatingConversation(false);
        }
    }

    async function handleRenameConversation(
        conversationId: string,
        title: string
    ) {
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
    }

    async function handleDeleteConversation(conversationId: string) {
        const confirmed = window.confirm(
            "Are you sure you want to delete this conversation? This action cannot be undone."
        );

        if (!confirmed) {
            return;
        }

        await removeConversation(conversationId);

        setConversations((previous) =>
            previous.filter(
                (conversation) => conversation._id !== conversationId
            )
        );
    }

    function handleSelectConversation(conversationId: string) {
        navigate("/", {
            state: {
                openConversationId: conversationId,
            },
        });
    }

    const today = new Date();

    const createdToday = conversations.filter((conversation) => {
        const date = new Date(conversation.createdAt);

        return (
            date.getFullYear() === today.getFullYear() &&
            date.getMonth() === today.getMonth() &&
            date.getDate() === today.getDate()
        );
    }).length;

    const recentConversations = [...conversations]
        .sort(
            (a, b) =>
                new Date(b.updatedAt).getTime() -
                new Date(a.updatedAt).getTime()
        )
        .slice(0, 5);

    function formatUpdatedAt(dateString: string) {
        const date = new Date(dateString);

        if (Number.isNaN(date.getTime())) {
            return "Recently";
        }

        return date.toLocaleDateString(undefined, {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
    }

    const isDark = true;

    return (
        <MainLayout
            conversations={conversations}
            activeConversationId={null}
            conversationsLoading={loading}
            conversationsError={loadError}
            creatingConversation={creatingConversation}
            onNewChat={handleNewChat}
            onSelectConversation={handleSelectConversation}
            onRetryConversations={loadConversations}
            onRenameConversation={handleRenameConversation}
            onDeleteConversation={handleDeleteConversation}
        >
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8 md:px-10">
                <div className="mx-auto w-full max-w-5xl">
                    <div className="mb-9 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <p className="text-sm font-medium text-violet-400">
                                Workspace
                            </p>

                            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-100">
                                Overview
                            </h1>

                            <p className="mt-2 text-sm text-zinc-500">
                                Your Sightline AI workspace at a glance.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => void handleNewChat()}
                            disabled={creatingConversation}
                            className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500 disabled:opacity-60"
                        >
                            {creatingConversation
                                ? "Creating..."
                                : "+ New Chat"}
                        </button>
                    </div>

                    {loadError && (
                        <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
                            {loadError}
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="rounded-2xl border border-white/[0.07] bg-[#111114] p-6">
                            <p className="text-sm text-zinc-500">
                                Total Conversations
                            </p>

                            <p className="mt-4 text-3xl font-semibold text-zinc-100">
                                {loading ? "—" : conversations.length}
                            </p>

                            <p className="mt-2 text-xs text-zinc-600">
                                All your conversations
                            </p>
                        </div>

                        <div className="rounded-2xl border border-white/[0.07] bg-[#111114] p-6">
                            <p className="text-sm text-zinc-500">
                                Created Today
                            </p>

                            <p className="mt-4 text-3xl font-semibold text-zinc-100">
                                {loading ? "—" : createdToday}
                            </p>

                            <p className="mt-2 text-xs text-zinc-600">
                                Conversations started today
                            </p>
                        </div>
                    </div>

                    <div className="mt-8 rounded-2xl border border-white/[0.07] bg-[#111114]">
                        <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-5">
                            <div>
                                <h2 className="text-base font-semibold text-zinc-100">
                                    Recent Conversations
                                </h2>

                                <p className="mt-1 text-xs text-zinc-500">
                                    Pick up where you left off.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => navigate("/")}
                                className="text-xs font-medium text-violet-400 transition hover:text-violet-300"
                            >
                                Open Chat
                            </button>
                        </div>

                        {loading ? (
                            <div className="space-y-4 p-6">
                                {[1, 2, 3].map((item) => (
                                    <div
                                        key={item}
                                        className="h-12 animate-pulse rounded-lg bg-white/[0.04]"
                                    />
                                ))}
                            </div>
                        ) : recentConversations.length === 0 ? (
                            <div className="px-6 py-12 text-center">
                                <p className="text-sm text-zinc-400">
                                    No conversations yet.
                                </p>

                                <p className="mt-2 text-xs text-zinc-600">
                                    Start a new chat to see your activity here.
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-white/[0.05]">
                                {recentConversations.map((conversation) => (
                                    <button
                                        key={conversation._id}
                                        type="button"
                                        onClick={() =>
                                            handleSelectConversation(
                                                conversation._id
                                            )
                                        }
                                        className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition hover:bg-white/[0.03]"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-zinc-200">
                                                {conversation.title ||
                                                    "New Conversation"}
                                            </p>

                                            <p className="mt-1 text-xs text-zinc-600">
                                                Updated{" "}
                                                {formatUpdatedAt(
                                                    conversation.updatedAt
                                                )}
                                            </p>
                                        </div>

                                        <span className="shrink-0 text-xs text-violet-400">
                                            Open →
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}

export default Overview;
