import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";

import api from "../services/api";

interface AuthUser {
    _id: string;
    name: string;
    email: string;
    role: string;
}

interface AuthContextType {
    user: AuthUser | null;
    token: string | null;
    loading: boolean;
    isAuthenticated: boolean;
    login: (email: string, password: string) => Promise<void>;
    signup: (
        name: string,
        email: string,
        password: string
    ) => Promise<void>;
    logout: () => Promise<void>;
}

interface AuthProviderProps {
    children: ReactNode;
}

const AuthContext = createContext<AuthContextType | undefined>(
    undefined
);

const TOKEN_KEY = "sightline_token";

function getResponseData(response: unknown): Record<string, unknown> {
    if (
        typeof response === "object" &&
        response !== null &&
        "data" in response
    ) {
        const outerData = (response as { data: unknown }).data;

        if (
            typeof outerData === "object" &&
            outerData !== null
        ) {
            if ("data" in outerData) {
                const nestedData = (
                    outerData as { data: unknown }
                ).data;

                if (
                    typeof nestedData === "object" &&
                    nestedData !== null
                ) {
                    return nestedData as Record<string, unknown>;
                }
            }

            return outerData as Record<string, unknown>;
        }
    }

    return {};
}


function extractUser(data: Record<string, unknown>): AuthUser | null {
    const userData = (
        data.user && typeof data.user === "object"
            ? data.user
            : data
    ) as Record<string, unknown>;

    const id =
        userData._id ??
        userData.id ??
        (typeof data.user === "string" ? data.user : undefined);

    if (
        typeof id !== "string" ||
        typeof userData.name !== "string" ||
        typeof userData.email !== "string"
    ) {
        return null;
    }

    return {
        _id: id,
        name: userData.name,
        email: userData.email,
        role:
            typeof userData.role === "string"
                ? userData.role
                : "user",
    };
}


function AuthProvider({ children }: AuthProviderProps) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const saveSession = useCallback(
        (newToken: string, newUser: AuthUser) => {
            localStorage.setItem(TOKEN_KEY, newToken);

            api.defaults.headers.common.Authorization =
                `Bearer ${newToken}`;

            setToken(newToken);
            setUser(newUser);
        },
        []
    );

    const clearSession = useCallback(() => {
        localStorage.removeItem(TOKEN_KEY);

        delete api.defaults.headers.common.Authorization;

        setToken(null);
        setUser(null);
    }, []);

    // Restore the existing session when the app loads.
    useEffect(() => {
        async function restoreSession() {
            const savedToken = localStorage.getItem(TOKEN_KEY);

            if (!savedToken) {
                setLoading(false);
                return;
            }

            api.defaults.headers.common.Authorization =
                `Bearer ${savedToken}`;

            setToken(savedToken);

            try {
                const response = await api.get("/auth/getMe");
                const responseData = getResponseData(response);
                const currentUser = extractUser(responseData);

                if (!currentUser) {
                    throw new Error("Invalid user response.");
                }

                setUser(currentUser);
            } catch {
                clearSession();
            } finally {
                setLoading(false);
            }
        }

        restoreSession();
    }, [clearSession]);

    // Login existing user.
    const login = useCallback(
        async (email: string, password: string) => {
            const response = await api.post("/auth/login", {
                email,
                password,
            });

            const responseData = getResponseData(response);

            const newToken = responseData.token;
            const newUser = extractUser(responseData);

            if (
                typeof newToken !== "string" ||
                !newUser
            ) {
                throw new Error(
                    "Invalid login response from server."
                );
            }

            saveSession(newToken, newUser);
        },
        [saveSession]
    );

    // Register a new user.
    const signup = useCallback(
        async (
            name: string,
            email: string,
            password: string
        ) => {
            const response = await api.post("/auth/signup", {
                name,
                email,
                password,
            });

            const responseData = getResponseData(response);

            const newToken = responseData.token;
            const newUser = extractUser(responseData);

            if (
                typeof newToken !== "string" ||
                !newUser
            ) {
                throw new Error(
                    "Invalid signup response from server."
                );
            }

            saveSession(newToken, newUser);
        },
        [saveSession]
    );

    // Logout current user.
    const logout = useCallback(async () => {
        try {
            await api.post("/auth/logout");
        } finally {
            clearSession();
        }
    }, [clearSession]);

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                loading,
                isAuthenticated: Boolean(user && token),
                login,
                signup,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth must be used inside AuthProvider."
        );
    }

    return context;
}

export default AuthProvider;
