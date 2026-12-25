import type { ReactNode } from "react";
import Sidebar from "./Sidebar";
import type { Conversation } from "../../services/conversation.service";

interface MainLayoutProps {
    children: ReactNode;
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
    onDeleteConversation: (conversationId: string) => Promise<void>;
}

function MainLayout({
    children,
    conversations,
    activeConversationId,
    conversationsLoading,
    creatingConversation,
    onNewChat,
    onSelectConversation,
    onRenameConversation,
    onDeleteConversation,
}: MainLayoutProps) {
    return (
        <div className="flex h-screen w-full overflow-hidden bg-[#09090b] text-zinc-100">
            <Sidebar
                conversations={conversations}
                activeConversationId={activeConversationId}
                conversationsLoading={conversationsLoading}
                creatingConversation={creatingConversation}
                onNewChat={onNewChat}
                onSelectConversation={onSelectConversation}
                onRenameConversation={onRenameConversation}
                onDeleteConversation={onDeleteConversation}
            />

            <main className="flex h-screen min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                {children}
            </main>
        </div>
    );
}

export default MainLayout;