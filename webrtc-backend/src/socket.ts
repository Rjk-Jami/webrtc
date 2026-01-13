import { Server, Socket } from 'socket.io';
import prisma from './lib/prisma';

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


                socket.join(username);
            } catch (e) {
                console.error("Error creating/updating user on socket connect", e);
            }
        }

        socket.on('disconnect', async () => {
            console.log('User disconnected:', socket.id);
            if (username) {
                try {
                    await prisma.user.update({
                        where: { username },
                        data: { online: false }
                    });
                    const users = await prisma.user.findMany();
                    io.emit('users', users);
                } catch (e) {
                    console.error("Error updating user on disconnect", e);
                }
            }
        });
    });
};
