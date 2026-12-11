import type { Request, Response } from 'express';
import type { UpdateMyProfileInput } from '../schemas/profile.schema.js';
import {
  getMyPlayerProfile,
  updateMyPlayerProfile,
} from '../services/player-profile.service.js';

/**
 * Returns the authenticated player's comprehensive profile and gaming statistics.
 */
export async function getMyProfile(req: Request, res: Response): Promise<void> {
  const profile = await getMyPlayerProfile(req.user!.id);
  if (!profile) {
    res.status(404).json({ error: 'Hráčský profil nebyl nalezen.' });
    return;
  }
  res.json(profile);
}

/**
 * Updates the authenticated player's editable profile details (`username`, `bio`, `avatarUrl`).
 */
export async function updateMyProfile(
  req: Request<{}, {}, UpdateMyProfileInput>,
  res: Response
): Promise<void> {
  const result = await updateMyPlayerProfile(req.user!.id, req.body);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ user: result.user });
}
