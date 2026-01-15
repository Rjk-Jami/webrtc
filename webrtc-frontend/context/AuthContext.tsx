"use client";

import {
    createContext,
    useContext,
    useEffect,
    useState,
    ReactNode,
} from "react";
import api from "@/lib/axios";

interface User {
    username: string;
    online: boolean;
    id?: string;
}

interface AuthContextType {
    user: User | null;
    login: (username: string, password?: string) => Promise<void>;
    logout: () => Promise<void>;
    isLoading: boolean;
    isInitialized: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isInitialized, setIsInitialized] = useState(false);

    useEffect(() => {
        // Load user from localStorage on mount
        const savedUser = localStorage.getItem("user");
        if (savedUser) {
            try {
                const parsedUser = JSON.parse(savedUser);
                setUser(parsedUser);
            } catch (error) {
                console.error("Failed to parse saved user:", error);
                localStorage.removeItem("user");
            }
        }
        setIsInitialized(true);
    }, []);

    const login = async (username: string, password?: string) => {
        setIsLoading(true);
        try {
            const response = await api.post("/login", {
                username,
                password: password || "default-password"
            });

            const data = response.data;
            setUser(data);

            // Save to localStorage
            localStorage.setItem("user", JSON.stringify(data));
        } catch (error: any) {
            console.error("Login error:", error.response?.data || error.message);
        } finally {
            setIsLoading(false);
        }
    };

    const logout = async () => {
        setIsLoading(true);
        try {
            if (user?.username) {
                // Call backend logout API
                await api.post("/logout", {
                    username: user.username
                });
            }
        } catch (error: any) {
            console.error("Logout error:", error.response?.data || error.message);
        } finally {
            // Clean up regardless of API call success
            localStorage.removeItem("user");
            setUser(null);
            setIsLoading(false);
        }
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, isLoading, isInitialized }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}
