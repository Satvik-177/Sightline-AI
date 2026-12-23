import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    ArrowRight,
    Bot,
    LockKeyhole,
    Mail,
    User,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";

function Signup() {
    const navigate = useNavigate();
    const { signup } = useAuth();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setError("");
        setLoading(true);

        try {
            await signup(name.trim(), email.trim(), password);
            navigate("/", { replace: true });
        } catch (err: unknown) {
            const message =
                typeof err === "object" &&
                err !== null &&
                "response" in err
                    ? (err as {
                        response?: {
                            data?: {
                                message?: string;
                            };
                        };
                    }).response?.data?.message
                    : undefined;

            setError(
                message || "Account creation failed. Please try again."
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-5 py-12">
            <div className="w-full max-w-[420px]">

                {/* Branding */}
                <Link to="/login" className="mb-10 flex items-center justify-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600 shadow-lg shadow-violet-600/20">
                        <Bot size={24} className="text-white" />
                    </div>

                    <span className="text-xl font-semibold tracking-wide text-white">
                        Sightline AI
                    </span>
                </Link>

                {/* Signup Card */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-7 shadow-2xl shadow-black/30 sm:p-9">

                    <div className="mb-8 text-center">
                        <h1 className="text-2xl font-semibold text-white">
                            Create your account
                        </h1>

                        <p className="mt-2 text-sm text-zinc-500">
                            Get started with your intelligent workspace.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">

                        {/* Name */}
                        <div>
                            <label className="mb-2 block text-sm font-medium text-zinc-300">
                                Full name
                            </label>

                            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#09090b] px-4 transition focus-within:border-violet-500/60">
                                <User size={17} className="shrink-0 text-zinc-500" />

                                <input
                                    type="text"
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                    placeholder="Your name"
                                    autoComplete="name"
                                    required
                                    className="h-12 w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
                                />
                            </div>
                        </div>

                        {/* Email */}
                        <div>
                            <label className="mb-2 block text-sm font-medium text-zinc-300">
                                Email address
                            </label>

                            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#09090b] px-4 transition focus-within:border-violet-500/60">
                                <Mail size={17} className="shrink-0 text-zinc-500" />

                                <input
                                    type="email"
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    placeholder="you@example.com"
                                    autoComplete="email"
                                    required
                                    className="h-12 w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div>
                            <label className="mb-2 block text-sm font-medium text-zinc-300">
                                Password
                            </label>

                            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#09090b] px-4 transition focus-within:border-violet-500/60">
                                <LockKeyhole size={17} className="shrink-0 text-zinc-500" />

                                <input
                                    type="password"
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    placeholder="Create a password"
                                    autoComplete="new-password"
                                    required
                                    minLength={8}
                                    className="h-12 w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
                                />
                            </div>
                        </div>

                        {/* Error */}
                        {error && (
                            <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                                {error}
                            </div>
                        )}

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading ? "Creating account..." : "Create account"}
                            {!loading && <ArrowRight size={17} />}
                        </button>
                    </form>

                    <p className="mt-7 text-center text-sm text-zinc-500">
                        Already have an account?{" "}
                        <Link
                            to="/login"
                            className="font-medium text-violet-400 transition hover:text-violet-300"
                        >
                            Sign in
                        </Link>
                    </p>
                </div>

                <p className="mt-7 text-center text-xs text-zinc-600">
                    Intelligent conversations start here.
                </p>
            </div>
        </div>
    );
}

export default Signup;
