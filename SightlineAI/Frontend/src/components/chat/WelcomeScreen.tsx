import {
    Activity,
    Command,
    Sparkles,
} from "lucide-react";

interface WelcomeScreenProps {
    onSelectPrompt: (prompt: string) => void;
}

function WelcomeScreen({
    onSelectPrompt,
}: WelcomeScreenProps) {
    const prompts = {
        explore:
            "I have an idea that I'd like to explore. Help me break it down, understand its key concepts, discover possibilities, and identify practical applications.",
        solve:
            "I have a problem that I'd like to solve. Help me understand the issue, analyze possible causes, and work towards a practical solution.",
    };

    return (
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-12">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-500/10 shadow-[0_0_60px_rgba(139,92,246,0.12)]">
                <Sparkles size={29} className="text-violet-300" />
            </div>

            <p className="mb-3 text-xs font-medium uppercase tracking-[0.25em] text-violet-400">
                Welcome to Sightline
            </p>

            <h2 className="max-w-2xl text-center text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Intelligence that moves

                <span className="block text-zinc-500">
                    your ideas forward.
                </span>
            </h2>

            <p className="mt-5 max-w-lg text-center text-sm leading-7 text-zinc-500">
                Ask questions, explore ideas, analyze images
                and continue conversations with your AI assistant.
            </p>

            {/* Suggestion Cards */}
            <div className="mt-12 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                    type="button"
                    onClick={() => onSelectPrompt(prompts.explore)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 text-left transition hover:border-violet-400/30 hover:bg-white/[0.045] focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                >
                    <Command size={18} className="mb-3 text-violet-400" />

                    <p className="text-sm font-medium text-zinc-200">
                        Explore an idea
                    </p>

                    <p className="mt-1 text-xs leading-5 text-zinc-500">
                        Break down complex topics and discover new possibilities.
                    </p>
                </button>

                <button
                    type="button"
                    onClick={() => onSelectPrompt(prompts.solve)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 text-left transition hover:border-violet-400/30 hover:bg-white/[0.045] focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                >
                    <Activity size={18} className="mb-3 text-violet-400" />

                    <p className="text-sm font-medium text-zinc-200">
                        Solve a problem
                    </p>

                    <p className="mt-1 text-xs leading-5 text-zinc-500">
                        Get help with coding, debugging and technical challenges.
                    </p>
                </button>
            </div>
        </div>
    );
}

export default WelcomeScreen;
