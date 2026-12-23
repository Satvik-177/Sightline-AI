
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

function Sidebar() {
    const recentConversations = [
        "Understanding RAG architecture",
        "Node.js backend optimization",
        "Project deployment strategy",
    ];

    return (
        <aside className="hidden w-[260px] shrink-0 flex-col border-r border-white/[0.07] bg-[#0d0d10] md:flex">

            {/* Logo */}
            <div className="flex h-[72px] items-center gap-3 px-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600">
                    <Bot size={21} className="text-white" />
                </div>

                <div>
                    <h1 className="text-[15px] font-semibold tracking-wide">
                        Sightline AI
                    </h1>
                    <p className="text-[11px] text-zinc-500">
                        Intelligent workspace
                    </p>
                </div>
            </div>

            {/* New Chat */}
            <div className="px-4 pt-4">
                <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-medium transition hover:bg-violet-500">
                    <Plus size={17} />
                    New Chat
                </button>
            </div>

            {/* Navigation */}
            <div className="mt-7 px-3">
                <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
                    Workspace
                </p>

                <button className="flex w-full items-center gap-3 rounded-lg bg-white/[0.07] px-3 py-2.5 text-sm text-white">
                    <MessageSquare size={17} className="text-violet-400" />
                    Chats
                </button>

                <button className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 transition hover:bg-white/[0.04] hover:text-white">
                    <Activity size={17} />
                    Activity
                </button>
            </div>

            {/* Recent Conversations */}
            <div className="mt-8 flex-1 overflow-y-auto px-3">
                <div className="mb-3 flex items-center justify-between px-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
                        Recent conversations
                    </p>
                    <Search size={14} className="text-zinc-600" />
                </div>

                {recentConversations.map((conversation) => (
                    <button
                        key={conversation}
                        className="mb-1 w-full truncate rounded-lg px-3 py-2.5 text-left text-[13px] text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-200"
                    >
                        {conversation}
                    </button>
                ))}
            </div>

            {/* Bottom Sidebar */}
            <div className="border-t border-white/[0.07] p-3">
                <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-white/[0.04] hover:text-white">
                    <Settings size={17} />
                    Settings
                </button>

                <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-white/[0.04] hover:text-white">
                    <CircleHelp size={17} />
                    Help & Support
                </button>

                <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-500/20">
                        <UserRound size={18} className="text-violet-300" />
                    </div>

                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                            Your Account
                        </p>
                        <p className="text-xs text-zinc-500">
                            Personal workspace
                        </p>
                    </div>

                    <ChevronDown size={16} className="text-zinc-500" />
                </div>
            </div>
        </aside>
    );
}

export default Sidebar;
