import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import v1Routes from './routes/v1';
import prisma from './lib/prisma';
import { setupSocket } from './socket';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*", // Allow all for dev, restrict in prod
    }
});

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/v1', v1Routes);

// Socket.IO
setupSocket(io);

const PORT = process.env.PORT || 7001;

server.listen(PORT, async () => {
    console.log(`Server running on port ${PORT}`);
    try {
        await prisma.$connect();
        console.log("Database connected successfully! ✅");
    } catch (error) {
        console.error("Database connection failed! ❌", error);
    }
});
