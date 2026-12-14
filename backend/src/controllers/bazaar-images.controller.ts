import type { Request, Response } from 'express';
import * as imagesService from '../services/bazaar-images.service.js';
import type { UploadBazaarImageInput } from '../schemas/bazaar-image.schema.js';

function sendFailure(res: Response, failure: { status: number; error: string }): void {
  res.status(failure.status).json({ error: failure.error });
}

export async function uploadImage(
  req: Request<{ id: string }, {}, UploadBazaarImageInput>,
  res: Response
): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await imagesService.saveListingImage(req.params.id, actor, req.body.imageData);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }

  res.json({ listing: result.value });
}

export async function deleteImage(req: Request<{ id: string }>, res: Response): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await imagesService.removeListingImage(req.params.id, actor);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }

  res.json({ listing: result.value });
}

export async function getImage(req: Request<{ id: string }>, res: Response): Promise<void> {
  const image = await imagesService.findListingImage(req.params.id);
  if (!image) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }

  res.set({
    'Content-Type': image.mimeType,
    'Cache-Control': 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(Buffer.from(image.data));
}