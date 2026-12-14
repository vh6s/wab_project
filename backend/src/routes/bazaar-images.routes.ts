import { Router } from 'express';
import { deleteImage, getImage, uploadImage } from '../controllers/bazaar-images.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticate } from '../middlewares/auth.js';
import { uploadBazaarImageSchema } from '../schemas/bazaar-image.schema.js';

const router = Router();

/**
 * @openapi
 * /api/bazaar/{id}/image:
 *   get:
 *     tags:
 *       - Bazaar
 *     summary: Get the photo of a listing
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Image file
 *       404:
 *         description: Listing has no photo
 */
router.get('/:id/image', getImage);

/**
 * @openapi
 * /api/bazaar/{id}/image:
 *   put:
 *     tags:
 *       - Bazaar
 *     summary: Upload or replace the photo of my listing
 *     description: Accepts a base64 data URL of a JPEG, PNG or WebP image up to 70 kB.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Listing with the new photo
 *       400:
 *         description: Unsupported image
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not the owner
 *       404:
 *         description: Listing not found
 *       413:
 *         description: Image is too large
 */
router.put('/:id/image', authenticate, validate({ body: uploadBazaarImageSchema }), uploadImage);

/**
 * @openapi
 * /api/bazaar/{id}/image:
 *   delete:
 *     tags:
 *       - Bazaar
 *     summary: Remove the photo of my listing
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Listing without photo
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not the owner
 *       404:
 *         description: Listing not found
 */
router.delete('/:id/image', authenticate, deleteImage);

export default router;