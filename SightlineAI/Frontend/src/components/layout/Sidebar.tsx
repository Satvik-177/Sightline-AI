
import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import {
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
    RefreshCw,
} from "lucide-react";

import type { Conversation } from "../../services/conversation.service";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import SettingsModal from "./SettingsModal";
import HelpModal from "./HelpModal";
import ConversationHistoryControls from "./ConversationHistoryControls";

interface SidebarProps {
    conversations: Conversation[];
    activeConversationId: string | null;
    conversationsLoading: boolean;
    conversationsError: string;
    creatingConversation: boolean;
    mobileOpen: boolean;
    onCloseMobile: () => void;
    onNewChat: () => void;
    onSelectConversation: (conversationId: string) => void;
    onRetryConversations: () => void;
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
    conversationsError,
    creatingConversation,
    mobileOpen,
    onCloseMobile,
    onNewChat,
    onSelectConversation,
    onRetryConversations,
    onRenameConversation,
    onDeleteConversation,
}: SidebarProps) {
    const { user } = useAuth();
    const { theme } = useTheme();

    const navigate = useNavigate();
    const location = useLocation();

    const isDark = theme === "dark";
    const isOverviewActive = location.pathname === "/overview";

    const [searchQuery, setSearchQuery] = useState("");
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingTitle, setEditingTitle] = useState("");
    const [savingRename, setSavingRename] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [actionError, setActionError] = useState("");
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [helpOpen, setHelpOpen] = useState(false);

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
            setActionError("");

            await onRenameConversation(
                conversationId,
                trimmedTitle
            );

            setEditingId(null);
            setEditingTitle("");
        } catch {
            setActionError("Unable to rename conversation. Please try again.");
        } finally {
            setSavingRename(false);
        }
    }

    async function handleDelete(conversationId: string) {
        if (deletingId) {
            return;
        }

        setOpenMenuId(null);
        setActionError("");

        try {
            setDeletingId(conversationId);
            await onDeleteConversation(conversationId);
        } catch {
            setActionError("Unable to delete conversation. Please try again.");
        } finally {
            setDeletingId(null);
        }
    }

    function handleNewChatClick() {
        onCloseMobile();
        onNewChat();
    }

    function handleConversationSelect(conversationId: string) {
        onCloseMobile();
        onSelectConversation(conversationId);
    }

    function handleOpenOverview() {
        onCloseMobile();

        if (!isOverviewActive) {
            navigate("/overview");
        }
    }

    function handleOpenHelp() {
        setHelpOpen(true);
        onCloseMobile();
    }

    const sidebarClass = isDark
        ? "border-white/[0.06] bg-[#0d0d10] text-zinc-100"
        : "border-zinc-200 bg-white text-zinc-900";

    const secondaryText = isDark
        ? "text-zinc-400"
        : "text-zinc-600";

    const mutedText = isDark
        ? "text-zinc-600"
        : "text-zinc-400";

    const hoverClass = isDark
        ? "hover:bg-white/[0.04] hover:text-zinc-200"
        : "hover:bg-zinc-100 hover:text-zinc-900";

    return (
        <>
            <aside
                className={`fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-[280px] shrink-0 flex-col border-r transition-transform duration-300 ease-in-out md:static md:z-auto md:h-screen md:w-[260px] md:translate-x-0 md:transition-none ${
                    mobileOpen
                        ? "translate-x-0"
                        : "-translate-x-full"
                } ${sidebarClass}`}
            >
                {/* Branding */}
                <div className="flex h-[72px] shrink-0 items-center gap-3 px-5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 shadow-lg shadow-violet-600/20">
                        <Bot size={20} className="text-white" />
                    </div>

                    <span className="text-[15px] font-semibold tracking-wide">
                        Sightline AI
                    </span>

                    <ChevronDown
                        size={15}
                        className={`ml-auto ${mutedText}`}
                    />

                    <button
                        type="button"
                        onClick={onCloseMobile}
                        className="ml-1 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-white md:hidden"
                        aria-label="Close sidebar"
                    >
                        <X size={19} />
                    </button>
                </div>

                {/* New Chat */}
                <div className="shrink-0 px-3 pt-3">
                    <button
                        onClick={handleNewChatClick}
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
                <div className="shrink-0 px-3 pt-4">
                    <div className={`flex h-9 items-center gap-2 rounded-lg border px-3 transition ${
                        isDark
                            ? "border-white/[0.06] bg-white/[0.02] focus-within:bg-white/[0.04]"
                            : "border-zinc-200 bg-zinc-50 focus-within:bg-white"
                    }`}>
                        <Search
                            size={15}
                            className={`shrink-0 ${mutedText}`}
                        />

                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(event) =>
                                setSearchQuery(event.target.value)
                            }
                            placeholder="Search conversations"
                            className={`min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-zinc-500 ${
                                isDark ? "text-zinc-200" : "text-zinc-800"
                            }`}
                        />

                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery("")}
                                title="Clear search"
                                className={secondaryText}
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Workspace */}
                <div className="shrink-0 px-3 pt-6">
                    <p className={`mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] ${mutedText}`}>
                        Workspace
                    </p>

                    <button
                        type="button"
                        onClick={handleOpenOverview}
                        className={`flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm transition ${
                            isOverviewActive
                                ? "bg-violet-500/10 text-violet-500"
                                : `${secondaryText} ${hoverClass}`
                        }`}
                    >
                        Overview
                    </button>
                </div>

                {/* Conversation History */}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-7">
                    <div className="mb-3 flex items-center justify-between gap-1 px-3">
                        <p className={`min-w-0 flex-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${mutedText}`}>
                            Recent conversations
                        </p>

                        <span className={`shrink-0 text-[10px] tabular-nums ${mutedText}`}>
                            {searchQuery
                                ? `${filteredCount}/${conversations.length}`
                                : conversations.length}
                        </span>

                        <ConversationHistoryControls
                            activeConversationId={activeConversationId}
                            onCompleted={() => window.location.reload()}
                        />
                    </div>

                    {actionError && (
                        <div className="mb-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-[11px] leading-5 text-red-400">
                            {actionError}
                        </div>
                    )}

                    {conversationsLoading ? (
                        <div className="space-y-3 px-3 py-3">
                            <div className={`h-3 w-4/5 animate-pulse rounded ${isDark ? "bg-white/[0.06]" : "bg-zinc-200"}`} />
                            <div className={`h-3 w-3/5 animate-pulse rounded ${isDark ? "bg-white/[0.06]" : "bg-zinc-200"}`} />
                            <div className={`h-3 w-4/5 animate-pulse rounded ${isDark ? "bg-white/[0.06]" : "bg-zinc-200"}`} />
                            <div className={`h-3 w-2/3 animate-pulse rounded ${isDark ? "bg-white/[0.06]" : "bg-zinc-200"}`} />
                        </div>
                    ) : conversationsError ? (
                        <div className="px-3 py-6 text-center">
                            <MessageSquare
                                size={20}
                                className="mx-auto mb-2 text-red-400"
                            />

                            <p className={`text-xs ${secondaryText}`}>
                                Couldn't load conversations
                            </p>

                            <p className={`mt-1 text-[10px] leading-4 ${mutedText}`}>
                                Check your connection and try again.
                            </p>

                            <button
                                type="button"
                                onClick={onRetryConversations}
                                className="mx-auto mt-3 inline-flex items-center gap-2 rounded-lg bg-violet-600/15 px-3 py-2 text-xs font-medium text-violet-400 transition hover:bg-violet-600/25"
                            >
                                <RefreshCw size={13} />
                                Retry
                            </button>
                        </div>
                    ) : filteredCount === 0 ? (
                        <div className="px-3 py-6 text-center">
                            <MessageSquare
                                size={20}
                                className={`mx-auto mb-2 ${mutedText}`}
                            />

                            <p className={`text-xs ${secondaryText}`}>
                                {searchQuery
                                    ? "No matching conversations"
                                    : "No conversations yet"}
                            </p>

                            <p className={`mt-1 text-[10px] leading-4 ${mutedText}`}>
                                {searchQuery
                                    ? "Try a different search term."
                                    : "Start a new chat to get going."}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            {conversationGroups.map((group) => (
                                <section key={group.title}>
                                    <p className={`mb-2 px-3 text-[10px] font-medium ${mutedText}`}>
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

                                            const isDeleting =
                                                deletingId === conversation._id;

                                            return (
                                                <div
                                                    key={conversation._id}
                                                    className={`group relative flex h-9 items-center rounded-lg transition ${
                                                        isActive
                                                            ? "bg-violet-500/10 text-violet-500"
                                                            : `${secondaryText} ${hoverClass}`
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
                                                                className={`min-w-0 flex-1 rounded px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-violet-500 ${
                                                                    isDark
                                                                        ? "bg-white/[0.06] text-white"
                                                                        : "bg-zinc-100 text-zinc-900"
                                                                }`}
                                                            />

                                                            <button
                                                                type="button"
                                                                disabled={savingRename || !editingTitle.trim()}
                                                                onClick={() =>
                                                                    void handleSaveRename(conversation._id)
                                                                }
                                                                className="text-emerald-500 hover:text-emerald-400 disabled:opacity-50"
                                                                title="Save title"
                                                            >
                                                                <Check size={15} />
                                                            </button>

                                                            <button
                                                                type="button"
                                                                disabled={savingRename}
                                                                onClick={() => {
                                                                    setEditingId(null);
                                                                    setEditingTitle("");
                                                                }}
                                                                className={secondaryText}
                                                                title="Cancel"
                                                            >
                                                                <X size={15} />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <button
                                                                type="button"
                                                                disabled={isDeleting}
                                                                onClick={() =>
                                                                    handleConversationSelect(conversation._id)
                                                                }
                                                                title={conversation.title}
                                                                className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-lg px-3 text-left text-[13px] disabled:opacity-50"
                                                            >
                                                                <MessageSquare
                                                                    size={15}
                                                                    className={`shrink-0 ${
                                                                        isActive
                                                                            ? "text-violet-500"
                                                                            : mutedText
                                                                    }`}
                                                                />

                                                                <span className="truncate">
                                                                    {conversation.title || "New Conversation"}
                                                                </span>

                                                                {isActive && (
                                                                    <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
                                                                )}
                                                            </button>

                                                            <button
                                                                type="button"
                                                                disabled={isDeleting}
                                                                title="Conversation options"
                                                                onClick={() =>
                                                                    setOpenMenuId(
                                                                        isMenuOpen
                                                                            ? null
                                                                            : conversation._id
                                                                    )
                                                                }
                                                                className={`mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition ${
                                                                    isDark
                                                                        ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                                                                        : "text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
                                                                } disabled:opacity-50`}
                                                            >
                                                                {isDeleting ? (
                                                                    <RefreshCw size={14} className="animate-spin" />
                                                                ) : (
                                                                    <MoreHorizontal size={17} />
                                                                )}
                                                            </button>

                                                            {isMenuOpen && (
                                                                <div className={`absolute right-1 top-9 z-30 w-36 rounded-lg border p-1 shadow-xl ${
                                                                    isDark
                                                                        ? "border-white/[0.08] bg-[#18181b]"
                                                                        : "border-zinc-200 bg-white"
                                                                }`}>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setActionError("");
                                                                            setEditingId(conversation._id);
                                                                            setEditingTitle(conversation.title || "");
                                                                            setOpenMenuId(null);
                                                                        }}
                                                                        className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs transition ${
                                                                            isDark
                                                                                ? "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                                                                                : "text-zinc-700 hover:bg-zinc-100"
                                                                        }`}
                                                                    >
                                                                        <Pencil size={14} />
                                                                        Rename
                                                                    </button>

                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            void handleDelete(conversation._id)
                                                                        }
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
                <div className={`shrink-0 border-t px-3 py-3 ${
                    isDark ? "border-white/[0.06]" : "border-zinc-200"
                }`}>
                    <button
                        type="button"
                        onClick={() => {
                            setSettingsOpen(true);
                            onCloseMobile();
                        }}
                        className={`flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm transition ${secondaryText} ${hoverClass}`}
                    >
                        <Settings size={16} />
                        Settings
                    </button>

                    <button
                        type="button"
                        onClick={handleOpenHelp}
                        className={`flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm transition ${secondaryText} ${hoverClass}`}
                    >
                        <CircleHelp size={16} />
                        Help
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setSettingsOpen(true);
                            onCloseMobile();
                        }}
                        className={`mt-3 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition ${
                            isDark ? "hover:bg-white/[0.04]" : "hover:bg-zinc-100"
                        }`}
                    >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-violet-500">
                            <UserRound size={16} />
                        </div>

                        <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium">
                                {user?.name || "Your account"}
                            </p>

                            <p className={`truncate text-[10px] ${mutedText}`}>
                                {user?.email || "Personal account"}
                            </p>
                        </div>
                    </button>
                </div>
            </aside>

            {settingsOpen && (
                <SettingsModal
                    onClose={() => setSettingsOpen(false)}
                />
            )}

            {helpOpen && (
                <HelpModal
                    onClose={() => setHelpOpen(false)}
                />
            )}
        </>
    );
}

export default Sidebar;
