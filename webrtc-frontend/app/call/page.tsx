"use client";

import { useAuth } from "@/context/AuthContext";
import { useSocket } from "@/context/SocketContext";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Mic, MicOff, Video, VideoOff, PhoneOff, Phone, Monitor } from "lucide-react"; // Assuming Lucide icons are available, if not I will replace with SVGs

function CallContent() {
    const searchParams = useSearchParams();
    const from = searchParams.get("from");
    const withUser = searchParams.get("with");
    const {
        handleCallAccept,
        handleCallReject,
        startCall,
        endCall,
        toggleMute,
        toggleVideo,
        shareScreen,
        isAudioEnabled,
        isVideoEnabled,
        localVideoRef,
        remoteVideoRef
    } = useSocket();



    // Determine the state of the call
    // If 'withUser' is present, we are the Caller and the call is already accepted (server-side), so we start immediately.
    // If 'from' is present, we are the Receiver and waiting to Accept.
    const [isCallActive, setIsCallActive] = useState(!!withUser);

    useEffect(() => {
        // If we are the caller (we have 'withUser'), initiate WebRTC offer immediately
        if (withUser) {
            startCall(withUser);
        }
    }, [withUser]);

    const handleAccept = () => {
        if (from) {
            handleCallAccept(from);
            setIsCallActive(true);
        }
    };

    const handleReject = () => {
        if (from) {
            handleCallReject(from);
        } else if (withUser) {
            endCall(withUser);
        }
    };

    const handleEndCall = () => {
        const target = from || withUser || "";
        endCall(target);
    };

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-gray-950 text-white overflow-hidden relative">

            {/* Background Gradient */}
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-900 via-purple-900 to-black opacity-80 z-0" />

            {/* --- Incoming Call UI --- */}
            {!isCallActive && from && (
                <div className="z-10 flex flex-col items-center space-y-12 animate-in fade-in zoom-in duration-500">
                    <div className="relative">
                        <div className="w-40 h-40 rounded-full bg-gradient-to-tr from-blue-500 to-purple-600 flex items-center justify-center text-5xl font-bold shadow-2xl z-10 relative border-4 border-white/10">
                            {from.charAt(0).toUpperCase()}
                        </div>
                        {/* Ripple Animation */}
                        <div className="absolute inset-0 rounded-full bg-blue-500 animate-ping opacity-20 duration-1000"></div>
                        <div className="absolute inset-0 rounded-full bg-purple-500 animate-ping delay-150 opacity-20 duration-1000"></div>
                    </div>

                    <div className="text-center space-y-2">
                        <h2 className="text-gray-400 text-lg font-medium tracking-widest uppercase">Incoming Call</h2>
                        <h1 className="text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-300 to-purple-300 drop-shadow-lg">
                            {from}
                        </h1>
                    </div>

                    <div className="flex items-center gap-16 mt-8">
                        {/* Reject Button */}
                        <button
                            onClick={handleReject}
                            className="group flex flex-col items-center gap-3 transition-transform hover:scale-105 active:scale-95"
                        >
                            <div className="w-20 h-20 rounded-full bg-red-500/20 backdrop-blur-md border border-red-500/30 flex items-center justify-center shadow-lg group-hover:bg-red-600 group-hover:shadow-red-500/50 transition-all duration-300">
                                <PhoneOff className="w-8 h-8 text-red-500 group-hover:text-white transition-colors" />
                            </div>
                            <span className="text-sm font-semibold text-gray-400 group-hover:text-red-400 transition-colors">Decline</span>
                        </button>

                        {/* Accept Button */}
                        <button
                            onClick={handleAccept}
                            className="group flex flex-col items-center gap-3 transition-transform hover:scale-105 active:scale-95"
                        >
                            <div className="w-20 h-20 rounded-full bg-green-500/20 backdrop-blur-md border border-green-500/30 flex items-center justify-center shadow-lg group-hover:bg-green-600 group-hover:shadow-green-500/50 transition-all duration-300 animate-pulse group-hover:animate-none">
                                <Phone className="w-8 h-8 text-green-500 group-hover:text-white transition-colors" />
                            </div>
                            <span className="text-sm font-semibold text-gray-400 group-hover:text-green-400 transition-colors">Accept</span>
                        </button>
                    </div>
                </div>
            )}

            {/* --- Active Call UI --- */}
            {isCallActive && (
                <div className="absolute inset-0 w-full h-full flex flex-col z-20">

                    {/* Remote Video (Full Screen) */}
                    <div className="relative flex-1 w-full h-full bg-black flex items-center justify-center">
                        <video
                            ref={remoteVideoRef}
                            autoPlay
                            playsInline
                            className="w-full h-full object-cover"
                        />

                        {/* Placeholder if no video yet */}
                        <div className="absolute inset-0 flex items-center justify-center -z-10">
                            <span className="text-gray-600 animate-pulse">Connecting...</span>
                        </div>
                    </div>

                    {/* Local Video (Picture-in-Picture) */}
                    <div className="absolute top-4 right-4 w-48 h-36 bg-gray-900 rounded-xl overflow-hidden shadow-2xl border border-white/20">
                        <video
                            ref={localVideoRef}
                            autoPlay
                            muted
                            playsInline
                            className="w-full h-full object-cover transform scale-x-[-1]"
                        />
                        {!isVideoEnabled && (
                            <div className="absolute inset-0 flex items-center justify-center bg-gray-800 text-gray-500">
                                <VideoOff className="w-8 h-8" />
                            </div>
                        )}
                    </div>

                    {/* Controls Bar */}
                    <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 flex items-center gap-6 px-8 py-4 bg-gray-900/60 backdrop-blur-xl rounded-full border border-white/10 shadow-2xl">

                        {/* Mute Toggle */}
                        <button
                            onClick={toggleMute}
                            className={`p-4 rounded-full transition-all duration-300 ${isAudioEnabled ? 'bg-gray-700/50 hover:bg-gray-600 text-white' : 'bg-red-500 text-white shadow-lg shadow-red-500/30'}`}
                        >
                            {isAudioEnabled ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
                        </button>

                        {/* End Call */}
                        <button
                            onClick={handleEndCall}
                            className="p-5 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-xl shadow-red-600/40 transition-all hover:scale-105 active:scale-95"
                        >
                            <PhoneOff className="w-8 h-8 fill-current" />
                        </button>

                        {/* Video Toggle */}
                        <button
                            onClick={toggleVideo}
                            className={`p-4 rounded-full transition-all duration-300 ${isVideoEnabled ? 'bg-gray-700/50 hover:bg-gray-600 text-white' : 'bg-red-500 text-white shadow-lg shadow-red-500/30'}`}
                        >
                            {isVideoEnabled ? <Video className="w-6 h-6" /> : <VideoOff className="w-6 h-6" />}
                        </button>

                        {/* Screen Share */}
                        <button
                            onClick={shareScreen}
                            className="p-4 rounded-full bg-gray-700/50 hover:bg-gray-600 text-white transition-all duration-300"
                            title="Share Screen"
                        >
                            <Monitor className="w-6 h-6" />
                        </button>

                    </div>

                    {/* Callee Info Overlay */}
                    <div className="absolute top-8 left-8 flex items-center gap-4 bg-black/40 backdrop-blur-md px-4 py-2 rounded-full border border-white/5">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 flex items-center justify-center font-bold">
                            {(from || withUser || "?").charAt(0).toUpperCase()}
                        </div>
                        <div className="text-white font-medium">
                            {from || withUser}
                        </div>
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                    </div>

                </div>
            )}
        </div>
    );
}

export default function CallPage() {
    return (
        <Suspense fallback={<div className="flex items-center justify-center h-screen bg-black text-white">Loading Call...</div>}>
            <CallContent />
        </Suspense>
    );
}
