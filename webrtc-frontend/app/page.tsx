"use client";

import { useAuth } from "@/context/AuthContext";
import { useSocket } from "@/context/SocketContext";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const { user, logout, isLoading, isInitialized } = useAuth();
  const { onlineUsers, handleCall } = useSocket();
  const router = useRouter();

  // Redirect to login if not authenticated
  useEffect(() => {
    if (isInitialized && !user) {
      router.push("/login");
    }
  }, [user, isInitialized, router]);

  const handleLogout = async () => {
    if (confirm("Are you sure you want to logout?")) {
      await logout();
      router.push("/login");
    }
  };

  // Show loading spinner while checking auth
  if (!isInitialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-white"></div>
      </div>
    );
  }

  // Don't show dashboard if not logged in (will redirect)
  if (!user) {
    return null;
  }

  return (
    <div className="flex min-h-screen flex-col items-center p-24">
      {/* Header with user info and logout */}
      <div className="w-full max-w-4xl mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-500 to-purple-600 bg-clip-text text-transparent">
            Dashboard
          </h1>
          <p className="text-gray-400 mt-2">Welcome back, <span className="font-semibold text-white">{user.username}</span></p>
        </div>
        <button
          onClick={handleLogout}
          disabled={isLoading}
          className="px-6 py-3 bg-gradient-to-r from-red-500 to-pink-600 text-white font-semibold rounded-lg shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-200 ease-in-out disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Logging out...
            </>
          ) : (
            "Logout"
          )}
        </button>
      </div>

      <div className="w-full max-w-2xl">
        <h2 className="text-2xl font-semibold mb-6 text-gray-200">Online Users</h2>
        <div className="space-y-3">
          {onlineUsers
            .filter((u) => u.username !== user.username)
            .map((u, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-4 bg-gradient-to-r from-gray-800 to-gray-900 rounded-lg border border-gray-700 hover:border-gray-600 transition-all duration-200 shadow-md hover:shadow-lg"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">
                    {u.online ? "🟢" : "⚪"}
                  </span>
                  <strong className="text-lg text-white">{u.username}</strong>
                </div>
                <button
                  disabled={!u.online}
                  onClick={() => handleCall(u)}
                  className={`px-5 py-2 rounded-lg font-semibold transition-all duration-200 ${u.online
                    ? "bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:shadow-lg hover:scale-105"
                    : "bg-gray-700 text-gray-500 cursor-not-allowed"
                    }`}
                >
                  📞 Call
                </button>
              </div>
            ))}
        </div>
        {onlineUsers.filter((u) => u.username !== user.username).length === 0 && (
          <div className="text-center p-8 bg-gray-800 rounded-lg border border-gray-700">
            <p className="text-gray-400 text-lg">No other users online.</p>
          </div>
        )}
      </div>
    </div>
  );
}

