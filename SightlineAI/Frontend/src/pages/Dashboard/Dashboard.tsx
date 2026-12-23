import MainLayout from "../../components/layout/MainLayout";
import ChatHeader from "../../components/chat/ChatHeader";
import WelcomeScreen from "../../components/chat/WelcomeScreen";
import ChatInput from "../../components/chat/ChatInput";

function Dashboard() {
    return (
        <MainLayout>
            <ChatHeader />

            <WelcomeScreen />

            <ChatInput />

            <footer className="pb-5 text-center text-[11px] text-zinc-700">
                Sightline AI · Built for intelligent conversations
            </footer>
        </MainLayout>
    );
}

export default Dashboard;
