import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import gamesRoutes from './games.routes.js';
import usersRoutes from './users.routes.js';
import sessionsRoutes from './sessions.routes.js';

const apiRouter = Router();

// Mount domain routes under /api
apiRouter.use('/health', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/games', gamesRoutes);
apiRouter.use('/users', usersRoutes);
apiRouter.use('/sessions', sessionsRoutes);

export default apiRouter;
