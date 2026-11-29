import type { FastifyInstance } from 'fastify';
import {
    register,
    login,
    refresh,
    logout,
    me,
} from '../controllers/AuthController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
    registerSchema,
    loginSchema,
    refreshSchema,
    logoutSchema,
    meSchema,
} from '../middlewares/authValidation.js';

export async function authRoutes(app: FastifyInstance) {
    app.post('/register', { schema: registerSchema }, register);
    app.post('/login', { schema: loginSchema }, login);
    app.post('/refresh', { schema: refreshSchema }, refresh);
    app.post('/logout', { schema: logoutSchema }, logout);
    app.get('/me', { preHandler: [authGuard], schema: meSchema }, me);
}