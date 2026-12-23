
import type { ReactNode } from "react";
import Sidebar from "./Sidebar";

interface MainLayoutProps {
    children: ReactNode;
}

function MainLayout({ children }: MainLayoutProps) {
    return (
        <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
            <Sidebar />

            <main className="flex min-h-screen min-w-0 flex-1 flex-col">
                {children}
            </main>
        </div>
    );
}

export default MainLayout;
