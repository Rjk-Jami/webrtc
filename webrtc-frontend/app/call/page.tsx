"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function CallContent() {
    const searchParams = useSearchParams();
    const username = searchParams.get("username");

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-black text-white">
            <h1 className="text-2xl mb-4">Calling {username}...</h1>
            {/* WebRTC logic would go here */}
            <div className="animate-pulse">
                <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center text-2xl">
                    📞
                </div>
            </div>
        </div>
    );
}

export default function CallPage() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <CallContent />
        </Suspense>
    );
}
