import type { Request, Response } from 'express';
import {
  listTournamentsQuerySchema,
  type CreateTournamentInput,
  type RecordMatchResultInput,
  type UpdateTournamentInput,
} from '../schemas/tournaments.schema.js';
import * as tournamentsService from '../services/tournaments/tournaments.service.js';
import * as tournamentMatchesService from '../services/tournaments/tournament-matches.service.js';
import * as tournamentSessionSyncService from '../services/tournaments/tournament-session-sync.service.js';

function sendFailure(
  res: Response,
  failure: {
    status: number;
    error: string;
    code?: string;
    group?: { id: string; name: string };
  }
): void {
  res.status(failure.status).json({
    error: failure.error,
    ...(failure.code ? { code: failure.code } : {}),
    ...(failure.group ? { group: failure.group } : {}),
  });
}

export async function listTournaments(req: Request, res: Response): Promise<void> {
  const parsed = listTournamentsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid filter parameters.' });
    return;
  }

  const viewer = req.user ? { id: req.user.id, role: req.user.role } : undefined;
  const result = await tournamentsService.listTournaments(parsed.data, viewer);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.json(result.value);
}

export async function getMyTournaments(req: Request, res: Response): Promise<void> {
  const items = await tournamentsService.listMyTournaments(req.user!.id);
  res.json({ items });
}

export async function getTournamentDetail(req: Request<{ id: string }>, res: Response): Promise<void> {
  const viewer = req.user ? { id: req.user.id, role: req.user.role } : undefined;
  const result = await tournamentsService.getTournamentDetail(req.params.id, viewer);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.json(result.value);
}

export async function createTournament(
  req: Request<{}, {}, CreateTournamentInput>,
  res: Response
): Promise<void> {
  const result = await tournamentsService.createTournament(req.user!.id, req.body);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.status(201).json({
    message: 'Tournament created successfully.',
    tournament: result.value,
  });
}

export async function updateTournament(
  req: Request<{ id: string }, {}, UpdateTournamentInput>,
  res: Response
): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await tournamentsService.updateTournament(req.params.id, actor, req.body);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.json({ tournament: result.value });
}

export async function deleteTournament(req: Request<{ id: string }>, res: Response): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await tournamentsService.deleteTournament(req.params.id, actor);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.json({ message: 'Tournament deleted successfully.' });
}

export async function registerForTournament(req: Request<{ id: string }>, res: Response): Promise<void> {
  const result = await tournamentsService.registerForTournament(
    req.params.id,
    req.user!.id,
    req.user!.role
  );
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.status(201).json({
    message: 'Registered for tournament successfully.',
    participant: result.value,
  });
}

export async function unregisterFromTournament(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  const result = await tournamentsService.unregisterFromTournament(req.params.id, req.user!.id);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.json({ message: 'Withdrew from tournament successfully.' });
}

export async function removeParticipant(
  req: Request<{ id: string; userId: string }>,
  res: Response
): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await tournamentsService.removeTournamentParticipant(
    req.params.id,
    req.params.userId,
    actor
  );
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.json({ message: 'Participant removed from tournament.' });
}

export async function startTournament(req: Request<{ id: string }>, res: Response): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await tournamentMatchesService.startTournament(req.params.id, actor);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.json(result.value);
}

export async function advancePlayoff(req: Request<{ id: string }>, res: Response): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await tournamentMatchesService.advanceGroupsToPlayoff(req.params.id, actor);
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.json(result.value);
}

export async function recordMatchResult(
  req: Request<{ id: string; matchId: string }, {}, RecordMatchResultInput>,
  res: Response
): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await tournamentMatchesService.recordMatchResult(
    req.params.id,
    req.params.matchId,
    actor,
    req.body
  );
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.json(result.value);
}

export async function createSessionForMatch(
  req: Request<{ id: string; matchId: string }>,
  res: Response
): Promise<void> {
  const actor = { id: req.user!.id, role: req.user!.role };
  const result = await tournamentSessionSyncService.createOrGetSessionForMatch(
    req.params.id,
    req.params.matchId,
    actor
  );
  if (!result.ok) {
    sendFailure(res, result);
    return;
  }
  res.status(result.value.alreadyExisted ? 200 : 201).json(result.value);
}
