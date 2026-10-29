import { Router } from 'express';
import {
  submitPlugin,
  getApprovedPlugins,
  getMyPlugins,
  getPluginById,
} from '../controllers/plugins.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticate } from '../middlewares/auth.js';
import { createPluginSchema } from '../schemas/plugins.schema.js';

const router = Router();

/**
 * @openapi
 * /api/plugins:
 *   post:
 *     tags:
 *       - Plugins
 *     summary: Submit a community UI plugin
 *     description: Submits a custom game layout / lobby plugin. The plugin is placed into PENDING status awaiting review by an administrator.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - gameId
 *               - uiSchema
 *             properties:
 *               name:
 *                 type: string
 *                 example: Mars Resource Production Board
 *               description:
 *                 type: string
 *                 example: Interactive production tracker and player board layout for Terraforming Mars.
 *               version:
 *                 type: string
 *                 example: 1.0.0
 *               gameId:
 *                 type: string
 *                 format: uuid
 *                 example: d290f1ee-6c54-4b01-90e6-d701748f0851
 *               uiSchema:
 *                 type: object
 *                 example:
 *                   layout: grid
 *                   widgets:
 *                     - type: counter
 *                       id: megacredits
 *                       label: MegaCredits
 *                       min: 0
 *                     - type: counter
 *                       id: steel
 *                       label: Steel
 *                       min: 0
 *               defaultState:
 *                 type: object
 *                 example:
 *                   megacredits: 20
 *                   steel: 0
 *                   titanium: 0
 *     responses:
 *       201:
 *         description: Plugin submitted and awaiting admin approval
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Board game not found
 */
router.post('/', authenticate, validate({ body: createPluginSchema }), submitPlugin);

/**
 * @openapi
 * /api/plugins:
 *   get:
 *     tags:
 *       - Plugins
 *     summary: List approved public plugins
 *     description: Retrieves all plugins that have been reviewed and approved by an administrator.
 *     parameters:
 *       - in: query
 *         name: gameId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter plugins designed for a specific board game
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by plugin name or description
 *     responses:
 *       200:
 *         description: List of approved plugins
 */
router.get('/', getApprovedPlugins);

/**
 * @openapi
 * /api/plugins/my:
 *   get:
 *     tags:
 *       - Plugins
 *     summary: Get plugins submitted by the authenticated user
 *     description: Returns all plugins authored by the current user along with their review status (PENDING, APPROVED, REJECTED) and rejection reasons.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of user's authored plugins
 *       401:
 *         description: Unauthorized
 */
router.get('/my', authenticate, getMyPlugins);

/**
 * @openapi
 * /api/plugins/{id}:
 *   get:
 *     tags:
 *       - Plugins
 *     summary: Get plugin details by ID
 *     description: Retrieves the complete schema and metadata for a plugin.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Plugin UUID
 *     responses:
 *       200:
 *         description: Plugin details
 *       403:
 *         description: Forbidden (plugin is not approved and user is not author/admin)
 *       404:
 *         description: Plugin not found
 */
router.get('/:id', getPluginById);

export default router;

