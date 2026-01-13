"use client";

import {
    createContext,
    useContext,
    useEffect,
    useState,
    ReactNode,
} from "react";
import { socket } from "@/lib/socket";
import api from "@/lib/axios";

interface User {
    username: string;
    online: boolean;
    id?: string;
}

interface AuthContextType {
    user: User | null;
    users: User[];
    login: (username: string, password?: string) => Promise<void>;
    logout: () => Promise<void>;
    onCall: (targetUser: User) => void;
    isLoading: boolean;
    isInitialized: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [users, setUsers] = useState<User[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isInitialized, setIsInitialized] = useState(false);

    useEffect(() => {
        // Load user from localStorage on mount
        const savedUser = localStorage.getItem("user");
        if (savedUser) {
            try {
                const parsedUser = JSON.parse(savedUser);
                setUser(parsedUser);
                socket.auth = { username: parsedUser.username };
                socket.connect();
            } catch (error) {
                console.error("Failed to parse saved user:", error);
                localStorage.removeItem("user");
            }
        }
        setIsInitialized(true);

        function onUsers(value: User[]) {
            setUsers(value);
        }

        socket.on("users", onUsers);

        return () => {
            socket.off("users", onUsers);
        };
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

            socket.auth = { username: data.username };
            socket.connect();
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
            socket.disconnect();
            setIsLoading(false);
        }
    };

    const onCall = (targetUser: User) => {
        window.open(
            `/call?username=${targetUser.username}`,
            "CallWindow",
            "width=800,height=600,menubar=no,toolbar=no,location=no,status=no"
        );
    };

    return (
        <AuthContext.Provider value={{ user, users, login, logout, onCall, isLoading, isInitialized }}>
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
