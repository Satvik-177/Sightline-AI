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
} from "lucide-react";

import type { Conversation } from "../../services/conversation.service";

interface SidebarProps {
    conversations: Conversation[];
    activeConversationId: string | null;
    conversationsLoading: boolean;
    creatingConversation: boolean;
    onNewChat: () => void;
    onSelectConversation: (conversationId: string) => void;
}

function Sidebar({
    conversations,
    activeConversationId,
    conversationsLoading,
    creatingConversation,
    onNewChat,
    onSelectConversation,
}: SidebarProps) {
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

                <ChevronDown size={15} className="ml-auto text-zinc-600" />
            </div>

            {/* New Chat */}
            <div className="px-3 pt-3">
                <button
                    onClick={onNewChat}
                    disabled={creatingConversation}
                    className="flex h-10 w-full items-center gap-3 rounded-lg bg-violet-600 px-3 text-sm font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <Plus size={17} />
                    {creatingConversation ? "Creating..." : "New Chat"}
                </button>
            </div>

            {/* Search */}
            <div className="px-3 pt-4">
                <button
                    type="button"
                    className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-zinc-500 transition hover:bg-white/[0.04] hover:text-zinc-300"
                >
                    <Search size={16} />
                    Search conversations
                </button>
            </div>

            {/* Workspace */}
            <div className="px-3 pt-6">
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                    Workspace
                </p>

                <button className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200">
                    <Activity size={16} />
                    Overview
                </button>
            </div>

            {/* Recent Conversations */}
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pt-7">
                <div className="mb-2 flex items-center justify-between px-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                        Recent conversations
                    </p>

                    <span className="text-[10px] text-zinc-600">
                        {conversations.length}
                    </span>
                </div>

                {conversationsLoading ? (
                    <div className="space-y-3 px-3 py-3">
                        <div className="h-3 w-4/5 animate-pulse rounded bg-white/[0.06]" />
                        <div className="h-3 w-3/5 animate-pulse rounded bg-white/[0.06]" />
                        <div className="h-3 w-4/5 animate-pulse rounded bg-white/[0.06]" />
                    </div>
                ) : conversations.length === 0 ? (
                    <p className="px-3 py-4 text-xs leading-5 text-zinc-600">
                        No conversations yet. Start a new chat to get going.
                    </p>
                ) : (
                    <div className="space-y-1">
                        {conversations.map((conversation) => {
                            const isActive =
                                conversation._id === activeConversationId;

                            return (
                                <button
                                    key={conversation._id}
                                    onClick={() =>
                                        onSelectConversation(conversation._id)
                                    }
                                    title={conversation.title}
                                    className={`flex h-9 w-full items-center gap-3 rounded-lg px-3 text-left text-[13px] transition ${
                                        isActive
                                            ? "bg-white/[0.08] text-white"
                                            : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                                    }`}
                                >
                                    <MessageSquare
                                        size={15}
                                        className="shrink-0 text-zinc-500"
                                    />

                                    <span className="truncate">
                                        {conversation.title || "New Conversation"}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Bottom Navigation */}
            <div className="border-t border-white/[0.06] px-3 py-3">
                <button className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200">
                    <Settings size={16} />
                    Settings
                </button>

                <button className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200">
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
