
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import Sidebar from "./Sidebar";
import type { Conversation } from "../../services/conversation.service";

interface MainLayoutProps {
    children: ReactNode;
    conversations: Conversation[];
    activeConversationId: string | null;
    conversationsLoading: boolean;
    conversationsError: string;
    creatingConversation: boolean;
    onNewChat: () => void;
    onSelectConversation: (conversationId: string) => void;
    onRetryConversations: () => void;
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
    conversationsError,
    creatingConversation,
    onNewChat,
    onSelectConversation,
    onRetryConversations,
    onRenameConversation,
    onDeleteConversation,
}: MainLayoutProps) {
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    useEffect(() => {
        function handleOpenSidebar() {
            setMobileSidebarOpen(true);
        }

        window.addEventListener(
            "sightline:open-sidebar",
            handleOpenSidebar
        );

        return () => {
            window.removeEventListener(
                "sightline:open-sidebar",
                handleOpenSidebar
            );
        };
    }, []);

    useEffect(() => {
        if (!mobileSidebarOpen) {
            return;
        }

        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setMobileSidebarOpen(false);
            }
        }

        window.addEventListener("keydown", handleEscape);

        return () => {
            window.removeEventListener("keydown", handleEscape);
        };
    }, [mobileSidebarOpen]);

    function handleNewChat() {
        setMobileSidebarOpen(false);
        onNewChat();
    }

    function handleSelectConversation(conversationId: string) {
        setMobileSidebarOpen(false);
        onSelectConversation(conversationId);
    }

    function handleToggleSidebar() {
        setSidebarCollapsed((previous) => !previous);
    }

    return (
        <div className="flex h-[100dvh] w-full overflow-hidden bg-[#09090b] text-zinc-100">
            {mobileSidebarOpen && (
                <button
                    type="button"
                    aria-label="Close sidebar"
                    onClick={() => setMobileSidebarOpen(false)}
                    className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] md:hidden"
                />
            )}

            <Sidebar
                conversations={conversations}
                activeConversationId={activeConversationId}
                conversationsLoading={conversationsLoading}
                conversationsError={conversationsError}
                creatingConversation={creatingConversation}
                mobileOpen={mobileSidebarOpen}
                collapsed={sidebarCollapsed}
                onToggleCollapse={handleToggleSidebar}
                onCloseMobile={() => setMobileSidebarOpen(false)}
                onNewChat={handleNewChat}
                onSelectConversation={handleSelectConversation}
                onRetryConversations={onRetryConversations}
                onRenameConversation={onRenameConversation}
                onDeleteConversation={onDeleteConversation}
            />

            <main className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                {children}
            </main>
        </div>
    );
}

export default MainLayout;
