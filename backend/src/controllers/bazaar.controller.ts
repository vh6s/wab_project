import type { Request, Response } from 'express';
import * as bazaarService from '../services/bazaar.service.js';
import {
  listListingsQuerySchema,
  type CreateListingInput,
  type UpdateListingInput,
} from '../schemas/bazaar.schema.js';

function sendFailure(res: Response, failure: { status: number; error: string }): void {
  res.status(failure.status).json({ error: failure.error });
}

export async function listListings(req: Request, res: Response): Promise<void> {
  const query = listListingsQuerySchema.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: 'Invalid filter parameters.' });
    return;
  }

  const { items, total } = await bazaarService.listListings(query.data);
  res.json({
    items,
    pagination: { total, limit: query.data.limit, offset: query.data.offset },
  });
}

export async function getMyListings(req: Request, res: Response): Promise<void> {
  const items = await bazaarService.listMyListings(req.user!.id);
  res.json({ items });
}

export async function getListing(req: Request<{ id: string }>, res: Response): Promise<void> {
  const listing = await bazaarService.findListing(req.params.id);
  if (!listing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }

  res.json({ listing });
}

export async function createListing(
  req: Request<{}, {}, CreateListingInput>,
  res: Response
): Promise<void> {
  const result = await bazaarService.createListing(req.user!.id, req.body);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }

  res.status(201).json({ listing: result.value });
}

export async function updateListing(
  req: Request<{ id: string }, {}, UpdateListingInput>,
  res: Response
): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await bazaarService.updateListing(req.params.id, actor, req.body);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }

  res.json({ listing: result.value });
}

export async function deleteListing(req: Request<{ id: string }>, res: Response): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await bazaarService.deleteListing(req.params.id, actor);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }

  res.status(204).send();
}


export async function getWishlistAlerts(req: Request, res: Response): Promise<void> {
  const items = await bazaarService.listWishlistAlerts(req.user!.id);
  res.json({ items });
}