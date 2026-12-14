import type { Request, Response } from 'express';
import * as messagesService from '../services/bazaar-messages.service.js';
import {
  bazaarThreadQuerySchema,
  type SendBazaarMessageInput,
} from '../schemas/bazaar.schema.js';

function sendFailure(res: Response, failure: { status: number; error: string }): void {
  res.status(failure.status).json({ error: failure.error });
}

export async function getMessages(req: Request<{ id: string }>, res: Response): Promise<void> {
  const query = bazaarThreadQuerySchema.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: 'Invalid conversation parameters.' });
    return;
  }

  const result = await messagesService.listMessages(req.params.id, req.user!.id, query.data.buyerId);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }

  res.json({ items: result.value });
}

export async function sendMessage(
  req: Request<{ id: string }, {}, SendBazaarMessageInput>,
  res: Response
): Promise<void> {
  const result = await messagesService.sendMessage(req.params.id, req.user!.id, req.body);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }

  res.status(201).json({ message: result.value });
}

export async function getConversations(req: Request<{ id: string }>, res: Response): Promise<void> {
  const result = await messagesService.listConversations(req.params.id, req.user!.id);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }

  res.json({ items: result.value });
}

export async function getChatSummary(req: Request<{ id: string }>, res: Response): Promise<void> {
  const result = await messagesService.getChatSummary(req.params.id, req.user!.id);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }

  res.json(result.value);
}

export async function getUnreadNotifications(req: Request, res: Response): Promise<void> {
  const notifications = await messagesService.listUnreadNotifications(req.user!.id);
  res.json(notifications);
}