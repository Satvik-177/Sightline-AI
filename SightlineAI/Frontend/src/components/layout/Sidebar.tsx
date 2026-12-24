
import { useMemo, useState } from "react";

import {
    Activity,
    Bot,
    ChevronDown,
    CircleHelp,
    MessageSquare,
    Plus,
    Search,
    Settings,
    UserRound,
    X,
    MoreHorizontal,
    Pencil,
    Trash2,
    Check,
} from "lucide-react";

import type { Conversation } from "../../services/conversation.service";

interface SidebarProps {
    conversations: Conversation[];
    activeConversationId: string | null;
    conversationsLoading: boolean;
    creatingConversation: boolean;
    onNewChat: () => void;
    onSelectConversation: (conversationId: string) => void;
    onRenameConversation: (
        conversationId: string,
        title: string
    ) => Promise<void>;
    onDeleteConversation: (
        conversationId: string
    ) => Promise<void>;
}

type ConversationGroup = {
    title: string;
    conversations: Conversation[];
};

function getConversationGroup(dateString: string): string {
    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
        return "Older";
    }

    const now = new Date();

    const today = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
    );

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const conversationDate = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    );

    if (conversationDate.getTime() >= today.getTime()) {
        return "Today";
    }

    if (conversationDate.getTime() === yesterday.getTime()) {
        return "Yesterday";
    }

    if (conversationDate.getTime() >= sevenDaysAgo.getTime()) {
        return "Previous 7 Days";
    }

    return "Older";
}

function Sidebar({
    conversations,
    activeConversationId,
    conversationsLoading,
    creatingConversation,
    onNewChat,
    onSelectConversation,
    onRenameConversation,
    onDeleteConversation,
}: SidebarProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingTitle, setEditingTitle] = useState("");
    const [savingRename, setSavingRename] = useState(false);

    const conversationGroups = useMemo(() => {
        const filteredConversations = [...conversations]
            .filter((conversation) =>
                (conversation.title || "New Conversation")
                    .toLowerCase()
                    .includes(searchQuery.trim().toLowerCase())
            )
            .sort(
                (a, b) =>
                    new Date(b.updatedAt).getTime() -
                    new Date(a.updatedAt).getTime()
            );

        const groupOrder = [
            "Today",
            "Yesterday",
            "Previous 7 Days",
            "Older",
        ];

        const grouped = new Map<string, Conversation[]>();

        for (const conversation of filteredConversations) {
            const groupName = getConversationGroup(
                conversation.updatedAt
            );

            const existing = grouped.get(groupName) || [];

            existing.push(conversation);
            grouped.set(groupName, existing);
        }

        const result: ConversationGroup[] = [];

        for (const groupName of groupOrder) {
            const groupConversations = grouped.get(groupName);

            if (groupConversations?.length) {
                result.push({
                    title: groupName,
                    conversations: groupConversations,
                });
            }
        }

        return result;
    }, [conversations, searchQuery]);

    const filteredCount = conversationGroups.reduce(
        (total, group) => total + group.conversations.length,
        0
    );

    async function handleSaveRename(conversationId: string) {
        const trimmedTitle = editingTitle.trim();

        if (!trimmedTitle || savingRename) {
            return;
        }

        try {
            setSavingRename(true);

            await onRenameConversation(
                conversationId,
                trimmedTitle
            );

            setEditingId(null);
            setEditingTitle("");
        } catch {
            window.alert("Unable to rename conversation.");
        } finally {
            setSavingRename(false);
        }
    }

    return (
        <aside className="hidden h-screen w-[260px] shrink-0 flex-col border-r border-white/[0.06] bg-[#0d0d10] md:flex">

            {/* Branding */}
            <div className="flex h-[72px] items-center gap-3 px-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 shadow-lg shadow-violet-600/20">
                    <Bot size={20} className="text-white" />
                </div>

                <span className="text-[15px] font-semibold tracking-wide text-white">
                    Sightline AI
                </span>

                <ChevronDown
                    size={15}
                    className="ml-auto text-zinc-600"
                />
            </div>

            {/* New Chat */}
            <div className="px-3 pt-3">
                <button
                    onClick={onNewChat}
                    disabled={creatingConversation}
                    className="flex h-10 w-full items-center gap-3 rounded-lg bg-violet-600 px-3 text-sm font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <Plus size={17} />

                    {creatingConversation
                        ? "Creating..."
                        : "New Chat"}
                </button>
            </div>

            {/* Search */}
            <div className="px-3 pt-4">
                <div className="flex h-9 items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 transition focus-within:border-violet-500/40 focus-within:bg-white/[0.04]">
                    <Search
                        size={15}
                        className="shrink-0 text-zinc-500"
                    />

                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(event) =>
                            setSearchQuery(event.target.value)
                        }
                        placeholder="Search conversations"
                        className="min-w-0 flex-1 bg-transparent text-xs text-zinc-200 outline-none placeholder:text-zinc-600"
                    />

                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            title="Clear search"
                            className="text-zinc-500 transition hover:text-white"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>
            </div>

            {/* Workspace */}
            <div className="px-3 pt-6">
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                    Workspace
                </p>

                <button
                    type="button"
                    className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200"
                >
                    <Activity size={16} />
                    Overview
                </button>
            </div>

            {/* Conversation History */}
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pt-7">
                <div className="mb-3 flex items-center justify-between px-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                        Recent conversations
                    </p>

                    <span className="text-[10px] tabular-nums text-zinc-600">
                        {searchQuery
                            ? `${filteredCount}/${conversations.length}`
                            : conversations.length}
                    </span>
                </div>

                {conversationsLoading ? (
                    <div className="space-y-3 px-3 py-3">
                        <div className="h-3 w-4/5 animate-pulse rounded bg-white/[0.06]" />
                        <div className="h-3 w-3/5 animate-pulse rounded bg-white/[0.06]" />
                        <div className="h-3 w-4/5 animate-pulse rounded bg-white/[0.06]" />
                        <div className="h-3 w-2/3 animate-pulse rounded bg-white/[0.06]" />
                    </div>
                ) : filteredCount === 0 ? (
                    <div className="px-3 py-6 text-center">
                        <MessageSquare
                            size={20}
                            className="mx-auto mb-2 text-zinc-700"
                        />

                        <p className="text-xs text-zinc-500">
                            {searchQuery
                                ? "No matching conversations"
                                : "No conversations yet"}
                        </p>

                        <p className="mt-1 text-[10px] leading-4 text-zinc-600">
                            {searchQuery
                                ? "Try a different search term."
                                : "Start a new chat to get going."}
                        </p>
                    </div>
                ) : (
                    <div className="space-y-5">
                        {conversationGroups.map((group) => (
                            <section key={group.title}>
                                <p className="mb-2 px-3 text-[10px] font-medium text-zinc-600">
                                    {group.title}
                                </p>

                                <div className="space-y-1">
                                    {group.conversations.map((conversation) => {
                                        const isActive =
                                            conversation._id === activeConversationId;

                                        const isEditing =
                                            editingId === conversation._id;

                                        const isMenuOpen =
                                            openMenuId === conversation._id;

                                        return (
                                            <div
                                                key={conversation._id}
                                                className={`group relative flex h-9 items-center rounded-lg transition ${
                                                    isActive
                                                        ? "bg-violet-500/10 text-white"
                                                        : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                                                }`}
                                            >
                                                {isEditing ? (
                                                    <div className="flex min-w-0 flex-1 items-center gap-1 px-2">
                                                        <input
                                                            autoFocus
                                                            value={editingTitle}
                                                            maxLength={120}
                                                            onChange={(event) =>
                                                                setEditingTitle(event.target.value)
                                                            }
                                                            onKeyDown={(event) => {
                                                                if (event.key === "Enter") {
                                                                    void handleSaveRename(conversation._id);
                                                                }

                                                                if (event.key === "Escape") {
                                                                    setEditingId(null);
                                                                    setEditingTitle("");
                                                                }
                                                            }}
                                                            className="min-w-0 flex-1 rounded bg-white/[0.06] px-2 py-1 text-xs text-white outline-none focus:ring-1 focus:ring-violet-500"
                                                        />

                                                        <button
                                                            type="button"
                                                            disabled={savingRename}
                                                            onClick={() =>
                                                                void handleSaveRename(conversation._id)
                                                            }
                                                            className="text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                                                            title="Save title"
                                                        >
                                                            <Check size={15} />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingId(null);
                                                                setEditingTitle("");
                                                            }}
                                                            className="text-zinc-500 hover:text-white"
                                                            title="Cancel"
                                                        >
                                                            <X size={15} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                onSelectConversation(conversation._id)
                                                            }
                                                            title={conversation.title}
                                                            className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-lg px-3 text-left text-[13px]"
                                                        >
                                                            <MessageSquare
                                                                size={15}
                                                                className={`shrink-0 ${
                                                                    isActive
                                                                        ? "text-violet-400"
                                                                        : "text-zinc-600"
                                                                }`}
                                                            />

                                                            <span className="truncate">
                                                                {conversation.title || "New Conversation"}
                                                            </span>

                                                            {isActive && (
                                                                <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                                                            )}
                                                        </button>

                                                        <button
                                                            type="button"
                                                            title="Conversation options"
                                                            onClick={() =>
                                                                setOpenMenuId(
                                                                    isMenuOpen
                                                                        ? null
                                                                        : conversation._id
                                                                )
                                                            }
                                                            className={`mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition hover:bg-white/[0.08] hover:text-white ${
                                                                isMenuOpen
                                                                    ? "text-white"
                                                                    : "text-zinc-400 opacity-100"
                                                            }`}
                                                        >
                                                            <MoreHorizontal size={17} />
                                                        </button>

                                                        {isMenuOpen && (
                                                            <div className="absolute right-1 top-9 z-30 w-36 rounded-lg border border-white/[0.08] bg-[#18181b] p-1 shadow-xl">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setEditingId(conversation._id);
                                                                        setEditingTitle(conversation.title || "");
                                                                        setOpenMenuId(null);
                                                                    }}
                                                                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-zinc-300 transition hover:bg-white/[0.06] hover:text-white"
                                                                >
                                                                    <Pencil size={14} />
                                                                    Rename
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={async () => {
                                                                        setOpenMenuId(null);

                                                                        try {
                                                                            await onDeleteConversation(conversation._id);
                                                                        } catch {
                                                                            window.alert(
                                                                                "Unable to delete conversation."
                                                                            );
                                                                        }
                                                                    }}
                                                                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/10 hover:text-red-300"
                                                                >
                                                                    <Trash2 size={14} />
                                                                    Delete
                                                                </button>
                                                            </div>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                )}
            </div>

            {/* Bottom Navigation */}
            <div className="border-t border-white/[0.06] px-3 py-3">
                <button
                    type="button"
                    className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200"
                >
                    <Settings size={16} />
                    Settings
                </button>

                <button
                    type="button"
                    className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200"
                >
                    <CircleHelp size={16} />
                    Help
                </button>

                <div className="mt-3 flex items-center gap-3 rounded-lg px-3 py-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-500/15 text-violet-300">
                        <UserRound size={16} />
                    </div>

                    <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-zinc-200">
                            Your workspace
                        </p>

                        <p className="text-[10px] text-zinc-600">
                            Personal account
                        </p>
                    </div>
                </div>
            </div>
        </aside>
    );
}

export default Sidebar;
