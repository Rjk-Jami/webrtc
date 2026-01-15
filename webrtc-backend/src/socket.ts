import { Server, Socket } from 'socket.io';
import prisma from './lib/prisma';

// Map: username -> array of socket IDs (supports multiple devices)
const socketRoom = new Map<string, string[]>();
const activeCalls = new Set<string>();

export const setupSocket = (io: Server) => {
    io.on('connection', async (socket: Socket) => {
        console.log('User connected:', socket.id);
        const username = socket.handshake.auth.username;

        if (username) {
            try {
                await prisma.user.update({
                    where: { username },
                    data: { online: true }
                });

                const users = await prisma.user.findMany();
                io.emit('users', users);

                // Add socket ID to user's device list
                const existingSockets = socketRoom.get(username) || [];
                existingSockets.push(socket.id);
                socketRoom.set(username, existingSockets);
                socket.join(username);
            } catch (e) {
                console.error("Error creating/updating user on socket connect", e);
            }
        }
        console.log(socketRoom, "socketRoom---------------")

        socket.on("call:user", async ({ to }) => {
            console.log("call:user", to)

            // Safety check: ensure username exists
            if (!username) {
                socket.emit("call:unavailable", { reason: "Not authenticated" })
                return
            }

            if (activeCalls.has(to)) {
                socket.emit("call:busy", { from: to });
                return;
            }

            const from = username
            const targetUser = await prisma.user.findUnique({ where: { username: to } })
            if (!targetUser || !targetUser.online) {
                socket.emit("call:unavailable", { reason: "User offline or not found" })
                return
            }
            // Send call to all devices of the target user
            const targetSocketIds = socketRoom.get(to);
            if (targetSocketIds && targetSocketIds.length > 0) {
                // Emit to all devices
                targetSocketIds.forEach((socketId: string) => {
                    io.to(socketId).emit("call:ring", { from })
                });
            } else {
                socket.emit("call:unavailable", { reason: "User offline or not found" })
            }
        })

        socket.on("call:accept", ({ from }) => {
            console.log("call:accept", from)
            activeCalls.add(from);
            activeCalls.add(username);
            io.to(from).emit("call:accepted", { by: username })
        })

        socket.on("call:reject", ({ to }) => {
            console.log("call:reject", to)
            io.to(to).emit("call:rejected", { by: username })
        })


        socket.on("webrtc:offer", ({ offer, to }) => {
            io.to(to).emit("webrtc:offer", { offer, from: username })
        })

        socket.on("webrtc:answer", ({ answer, to }) => {
            io.to(to).emit("webrtc:answer", { answer })
        })

        socket.on("webrtc:ice", ({ candidate, to }) => {
            io.to(to).emit("webrtc:ice", { candidate })
        })

        socket.on("call:ended", ({ to }) => {
            activeCalls.delete(username);
            activeCalls.delete(to);
            io.to(to).emit("call:ended")
        })

        socket.on('disconnect', async () => {
            console.log('User disconnected:', socket.id);
            if (username) {
                activeCalls.delete(username);
                try {
                    // Remove this socket ID from user's device list
                    const existingSockets = socketRoom.get(username) || [];
                    const updatedSockets = existingSockets.filter((id: string) => id !== socket.id);

                    if (updatedSockets.length > 0) {
                        // User still has other devices connected
                        socketRoom.set(username, updatedSockets);
                    } else {
                        // No more devices, remove from map and set offline
                        socketRoom.delete(username);
                        await prisma.user.update({
                            where: { username },
                            data: { online: false }
                        });
                    }
                    const users = await prisma.user.findMany();
                    io.emit('users', users);
                } catch (e) {
                    console.error("Error updating user on disconnect", e);
                }
            }
        });
    });
};
