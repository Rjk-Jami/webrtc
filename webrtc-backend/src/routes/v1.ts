import { Router } from 'express';
import { loginCallback, logoutCallback } from '../controllers/authController';

const router = Router();

router.post('/login', loginCallback);
router.post('/logout', logoutCallback);

export default router;
