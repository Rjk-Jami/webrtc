import { io } from "socket.io-client";

export const socket = io("http://192.168.31.152:7000", {
    // withCredentials: true,
    transports: ["websocket"],
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
});