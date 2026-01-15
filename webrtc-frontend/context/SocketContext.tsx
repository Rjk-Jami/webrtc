"use client";

import {
    createContext,
    useContext,
    useEffect,
    useState,
    ReactNode,
    useRef,
} from "react";
import { socket } from "@/lib/socket";
import { useAuth } from "./AuthContext";
import { rtcConfig } from "@/lib/webrtc";

interface User {
    username: string;
    online: boolean;
    id?: string;
}

interface SocketContextType {
    socket: typeof socket;
    onlineUsers: User[];
    handleCall: (targetUser: User) => void;
    handleCallAccept: (from: string) => void;
    handleCallReject: (from: string) => void;
    startCall: (targetUser: string) => void;
    endCall: (targetUser: string) => void;
    toggleMute: () => void;
    toggleVideo: () => void;
    shareScreen: () => Promise<void>;

    // State
    isVideoEnabled: boolean;
    isAudioEnabled: boolean;

    // Refs
    localVideoRef: React.RefObject<HTMLVideoElement | null>;
    remoteVideoRef: React.RefObject<HTMLVideoElement | null>;
    peerRef: React.RefObject<RTCPeerConnection | null>;
    localStreamRef: React.RefObject<MediaStream | null>;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export function SocketProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const [onlineUsers, setOnlineUsers] = useState<User[]>([]);

    const [isVideoEnabled, setIsVideoEnabled] = useState(true);
    const [isAudioEnabled, setIsAudioEnabled] = useState(true);

    const localVideoRef = useRef<HTMLVideoElement | null>(null);
    const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
    const peerRef = useRef<RTCPeerConnection | null>(null);
    const localStreamRef = useRef<MediaStream | null>(null);
    const iceCandidatesQueue = useRef<RTCIceCandidateInit[]>([]);

    // Tracks the username of the person we are currently in a call with
    const otherUserRef = useRef<string | null>(null);

    // Socket Connection
    useEffect(() => {
        if (user) {
            socket.auth = { username: user.username };
            socket.connect();
        } else {
            socket.disconnect();
        }

        return () => {
            socket.disconnect();
        };
    }, [user]);

    // Track Online Users
    useEffect(() => {
        function onUsers(value: User[]) {
            setOnlineUsers(value);
        }

        socket.on("users", onUsers);

        return () => {
            socket.off("users", onUsers);
        };
    }, []);

    // UX Improvements: Visibility & BeforeUnload
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.hidden) {
                console.log("User minimized call window");
            }
        };

        const handleBeforeUnload = () => {
            if (otherUserRef.current) {
                socket.emit("call:ended", { to: otherUserRef.current });
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);
        window.addEventListener("beforeunload", handleBeforeUnload);

        return () => {
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            window.removeEventListener("beforeunload", handleBeforeUnload);
        };
    }, []);

    const processIceQueue = async () => {
        if (peerRef.current && peerRef.current.remoteDescription) {
            while (iceCandidatesQueue.current.length > 0) {
                const candidate = iceCandidatesQueue.current.shift();
                if (candidate) {
                    try {
                        await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
                    } catch (e) {
                        console.error("Error processing queued ICE candidate", e);
                    }
                }
            }
        }
    };

    // Call Signalling Events (Main Window)
    useEffect(() => {
        socket.on("call:ring", ({ from }) => {
            window.open(`/call?from=${from}`, "IncomingCall", "width=800,height=600");
        });

        socket.on("call:unavailable", () => {
            alert("User is offline");
        });

        socket.on("call:busy", () => {
            alert("User is busy 📵");
        });

        socket.on("call:rejected", () => {
            alert("User rejected the call");
        });

        socket.on("call:accepted", ({ by }) => {
            otherUserRef.current = by;
            window.open(`/call?with=${by}`, "CallWindow", "width=800,height=600");
        });

        socket.on("call:ended", () => {
            cleanupCall();
            alert("Call ended by user");
            window.close();
        });

        return () => {
            socket.off("call:ring");
            socket.off("call:unavailable");
            socket.off("call:busy");
            socket.off("call:rejected");
            socket.off("call:accepted");
            socket.off("call:ended");
        };
    }, []);

    // WebRTC Handling (Call Window)
    useEffect(() => {
        socket.on("webrtc:offer", async ({ from, offer }) => {
            console.log("Received Offer from:", from);
            if (!user || from === user.username) return; // Ignore self-offers

            otherUserRef.current = from; // Set peer identity

            const stream = await startMedia();
            const pc = createPeer(from);

            if (stream) {
                stream.getTracks().forEach((track) => pc?.addTrack(track, stream));
            }

            if (pc) {
                // If we are already in a call or unstable, we might need to be careful, 
                // but createPeer resets the connection, so we are fresh 'new' state.
                await pc.setRemoteDescription(new RTCSessionDescription(offer));
                await processIceQueue();
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);

                socket.emit("webrtc:answer", { to: from, answer });
            }
        });

        socket.on("webrtc:answer", async ({ answer }) => {
            console.log("Received Answer");
            const pc = peerRef.current;
            // Only accept answer if we are actually waiting for one (state: have-local-offer)
            if (pc && pc.signalingState === "have-local-offer") {
                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(answer));
                    await processIceQueue();
                } catch (err) {
                    console.error("Error setting remote answer:", err);
                }
            } else {
                console.warn("Ignored remote answer. Current signaling state:", pc?.signalingState);
            }
        });

        socket.on("webrtc:ice", async ({ candidate }) => {
            const pc = peerRef.current;
            if (pc && pc.remoteDescription) {
                try {
                    await pc.addIceCandidate(new RTCIceCandidate(candidate));
                } catch (error) {
                    console.error("ICE error:", error);
                }
            } else {
                console.log("Queueing ICE candidate");
                iceCandidatesQueue.current.push(candidate);
            }
        });

        return () => {
            socket.off("webrtc:offer");
            socket.off("webrtc:answer");
            socket.off("webrtc:ice");
        };
    }, [user]);


    // --- Actions ---

    const handleCall = (targetUser: User) => {
        if (!user) return;
        socket.emit("call:user", {
            to: targetUser.username,
            from: user.username
        });
    };

    const handleCallAccept = (from: string) => {
        otherUserRef.current = from;
        socket.emit("call:accept", { from });
    };

    const handleCallReject = (to: string) => {
        socket.emit("call:reject", { to });
        window.close();
    };

    const startMedia = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                },
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });
            localStreamRef.current = stream;

            if (localVideoRef.current) {
                localVideoRef.current.srcObject = stream;
            }
            setIsVideoEnabled(true);
            setIsAudioEnabled(true);
            return stream;
        } catch (error) {
            console.error("Failed to access media devices:", error);
            return null;
        }
    };

    // Auto Reconnect / ICE Restart
    const restartIce = async () => {
        const otherUser = otherUserRef.current;
        if (!otherUser || !peerRef.current) return;

        console.log("Restarting ICE...");
        try {
            const offer = await peerRef.current.createOffer({ iceRestart: true });
            await peerRef.current.setLocalDescription(offer);

            socket.emit("webrtc:offer", {
                offer,
                to: otherUser
            });
        } catch (e) {
            console.error("Error restarting ICE", e);
        }
    };

    const createPeer = (targetUsername: string) => {
        if (peerRef.current) {
            peerRef.current.close();
        }

        const pc = new RTCPeerConnection(rtcConfig);

        pc.ontrack = (event) => {
            if (remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = event.streams[0];
            }
        };

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit("webrtc:ice", {
                    to: targetUsername,
                    candidate: event.candidate
                });
            }
        };

        // Monitoring Connection State for Reconnect
        pc.onconnectionstatechange = () => {
            const state = pc.connectionState;
            console.log("Connection state change:", state);
            if (state === "disconnected" || state === "failed") {
                console.log("Connection lost, attempting reconnect...");
                restartIce();
            }
        };

        peerRef.current = pc;
        return pc;
    };

    const startCall = async (targetUser: string) => {
        console.log("Initiating WebRTC Call to:", targetUser);
        otherUserRef.current = targetUser;
        const stream = await startMedia();
        const pc = createPeer(targetUser);

        if (stream && pc) {
            stream.getTracks().forEach((track) => pc.addTrack(track, stream));
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);

            socket.emit("webrtc:offer", {
                to: targetUser,
                offer
            });
        }
    };

    const toggleMute = () => {
        if (localStreamRef.current) {
            const enabled = !isAudioEnabled;
            localStreamRef.current.getAudioTracks().forEach(track => track.enabled = enabled);
            setIsAudioEnabled(enabled);
        }
    };

    const toggleVideo = () => {
        if (localStreamRef.current) {
            const enabled = !isVideoEnabled;
            localStreamRef.current.getVideoTracks().forEach(track => track.enabled = enabled);
            setIsVideoEnabled(enabled);
        }
    };

    // Screen Sharing
    const restoreCamera = () => {
        const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
        if (!cameraTrack || !peerRef.current) return;

        const sender = peerRef.current.getSenders().find(s => s.track?.kind === "video");
        if (sender) {
            sender.replaceTrack(cameraTrack);
        }
    };

    const shareScreen = async () => {
        try {
            const screenStream = await navigator.mediaDevices.getDisplayMedia({
                video: true,
            });
            const screenTrack = screenStream.getVideoTracks()[0];

            const sender = peerRef.current?.getSenders().find(s => s.track?.kind === "video");

            if (sender) {
                await sender.replaceTrack(screenTrack);
            }

            // Handle when user clicks "Stop Sharing" on browser UI
            screenTrack.onended = () => {
                restoreCamera();
            };

        } catch (error) {
            console.error("Error sharing screen:", error);
        }
    };

    const cleanupCall = () => {
        if (peerRef.current) {
            peerRef.current.close();
            peerRef.current = null;
        }

        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(track => track.stop());
            localStreamRef.current = null;
        }

        otherUserRef.current = null;
    };

    const endCall = (targetUser: string) => {
        cleanupCall();
        if (targetUser) {
            socket.emit("call:ended", { to: targetUser });
        }
        window.close();
    };

    return (
        <SocketContext.Provider value={{
            socket,
            onlineUsers,
            handleCall,
            handleCallAccept,
            handleCallReject,
            startCall,
            endCall,
            toggleMute,
            toggleVideo,
            shareScreen,
            isVideoEnabled,
            isAudioEnabled,
            localVideoRef,
            remoteVideoRef,
            peerRef,
            localStreamRef
        }}>
            {children}
        </SocketContext.Provider>
    );
}

export function useSocket() {
    const context = useContext(SocketContext);
    if (context === undefined) {
        throw new Error("useSocket must be used within a SocketProvider");
    }
    return context;
}
