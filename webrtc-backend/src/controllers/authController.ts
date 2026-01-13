import { Request, Response } from 'express';
import prisma from '../lib/prisma';

export const loginCallback = async (req: Request, res: Response): Promise<void> => {
    try {
        const { username, password } = req.body;

        console.log(username, password);





        if (!username || !password) {
            res.status(400).json({ error: 'Username and password are required' });
            return;
        }

        let user = await prisma.user.findUnique({
            where: { username },
        });

        if (!user) {
            // Create new user if not exists
            user = await prisma.user.create({
                data: {
                    username: username.toString(),
                    password: password.toString(), // Note: In production, hash this!
                    online: true,
                },
            });
            res.status(201).json(user);
        } else {
            // Verify password
            if (user.password !== password) {
                res.status(401).json({ error: 'Invalid credentials' });
                return;
            }
            // Update online status
            user = await prisma.user.update({
                where: { id: user.id },
                data: { online: true },
            });
            res.status(200).json(user);
        }
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const logoutCallback = async (req: Request, res: Response): Promise<void> => {
    try {
        const { username } = req.body;

        if (!username) {
            res.status(400).json({ error: 'Username is required' });
            return;
        }

        // Update user's online status to false
        const user = await prisma.user.update({
            where: { username },
            data: { online: false },
        });

        res.status(200).json({
            message: 'Logged out successfully',
            username: user.username
        });
    } catch (error: any) {
        console.error('Logout error:', error);

        // Handle case where user doesn't exist
        if (error.code === 'P2025') {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        res.status(500).json({ error: 'Internal server error' });
    }
}
