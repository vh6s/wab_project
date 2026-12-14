import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import gamesRoutes from './games.routes.js';
import usersRoutes from './users.routes.js';
import sessionsRoutes from './sessions.routes.js';
import pluginsRoutes from './plugins.routes.js';
import adminRoutes from './admin.routes.js';
import collectionRoutes from './collection.routes.js';
import groupsRoutes from './groups.routes.js';
import bazaarRoutes from './bazaar.routes.js';
import tournamentsRoutes from './tournaments.routes.js';
import venuesRoutes from './venues.routes.js';
import bazaarMessagesRoutes from './bazaar-messages.routes.js';
import notificationsRoutes from './notifications.routes.js';
import bazaarImagesRoutes from './bazaar-images.routes.js';

const apiRouter = Router();

// Mount domain routes under /api
apiRouter.use('/health', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/games', gamesRoutes);
apiRouter.use('/users', usersRoutes);
apiRouter.use('/sessions', sessionsRoutes);
apiRouter.use('/plugins', pluginsRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/collection', collectionRoutes);
apiRouter.use('/groups', groupsRoutes);
apiRouter.use('/bazaar', bazaarRoutes);
apiRouter.use('/bazaar', bazaarMessagesRoutes);
apiRouter.use('/bazaar', bazaarImagesRoutes);
apiRouter.use('/tournaments', tournamentsRoutes);
apiRouter.use('/venues', venuesRoutes);
apiRouter.use('/notifications', notificationsRoutes);

export default apiRouter;
