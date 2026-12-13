import type { Request, Response } from 'express';
import type {
  CreateGroupInput,
  CreateGroupMessageInput,
  JoinGroupInput,
  TransferGroupOwnershipInput,
  UpdateGroupInput,
} from '../schemas/groups.schema.js';
import { groupPaginationSchema } from '../schemas/groups.schema.js';
import * as groupsService from '../services/groups.service.js';
import { GroupServiceError } from '../services/groups.service.js';
import { getIO, revokeGroupChatAccess } from '../realtime/socket.js';

function handleGroupServiceError(error: unknown, res: Response): boolean {
  if (!(error instanceof GroupServiceError)) {
    return false;
  }

  res.status(error.status).json({ error: error.message });
  return true;
}

export async function createGroup(
  req: Request<{}, {}, CreateGroupInput>,
  res: Response
): Promise<void> {
  const group = await groupsService.createGroup(req.user!.id, req.body);
  res.status(201).json({ message: 'Group created successfully.', group });
}

export async function getGroups(req: Request, res: Response): Promise<void> {
  const pagination = groupPaginationSchema.parse(req.query);
  const result = await groupsService.listGroups(pagination);
  res.json(result);
}

export async function getMyGroups(req: Request, res: Response): Promise<void> {
  const groups = await groupsService.listMyGroups(req.user!.id);
  res.json({ groups });
}

export async function getGroup(req: Request<{ id: string }>, res: Response): Promise<void> {
  try {
    const group = await groupsService.getGroup(req.params.id);
    res.json({ group });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function getGroupMessages(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const messages = await groupsService.listGroupMessages(req.user!.id, req.params.id);
    res.json({ messages });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function createGroupMessage(
  req: Request<{ id: string }, {}, CreateGroupMessageInput>,
  res: Response
): Promise<void> {
  try {
    const chatMessage = await groupsService.createGroupMessage(
      req.user!.id,
      req.params.id,
      req.body.content
    );
    getIO()?.to(`group:${req.params.id}`).emit('group:chat:newMessage', chatMessage);
    res.status(201).json({ message: 'Message posted successfully.', chatMessage });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function updateGroup(
  req: Request<{ id: string }, {}, UpdateGroupInput>,
  res: Response
): Promise<void> {
  try {
    const group = await groupsService.updateGroup(req.user!.id, req.params.id, req.body);
    res.json({ message: 'Group updated successfully.', group });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function deleteGroup(req: Request<{ id: string }>, res: Response): Promise<void> {
  try {
    await groupsService.deleteGroup(req.user!.id, req.params.id);
    res.json({ message: 'Group deleted successfully.' });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function joinGroup(
  req: Request<{ id: string }, {}, JoinGroupInput>,
  res: Response
): Promise<void> {
  try {
    const membership = await groupsService.joinGroup(req.user!.id, req.params.id, req.body);
    res.status(201).json({ message: 'Joined group successfully.', membership });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function leaveGroup(req: Request<{ id: string }>, res: Response): Promise<void> {
  try {
    const result = await groupsService.leaveGroup(req.user!.id, req.params.id);
    revokeGroupChatAccess(req.params.id, req.user!.id);
    res.json({
      message: result.groupDeleted
        ? 'Left group and deleted empty group.'
        : 'Left group successfully.',
      groupDeleted: result.groupDeleted,
    });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function transferGroupOwnership(
  req: Request<{ id: string }, {}, TransferGroupOwnershipInput>,
  res: Response
): Promise<void> {
  try {
    await groupsService.transferGroupOwnership(req.user!.id, req.params.id, req.body);
    res.json({ message: 'Group ownership transferred successfully.' });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function getGroupMembers(req: Request<{ id: string }>, res: Response): Promise<void> {
  try {
    const members = await groupsService.listGroupMembers(req.user!.id, req.params.id);
    res.json({ members });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function removeMember(
  req: Request<{ id: string; userId: string }>,
  res: Response
): Promise<void> {
  try {
    await groupsService.removeMember(req.user!.id, req.params.id, req.params.userId);
    revokeGroupChatAccess(req.params.id, req.params.userId);
    res.json({ message: 'Member removed successfully.' });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function getGroupSessions(req: Request<{ id: string }>, res: Response): Promise<void> {
  try {
    const viewer = req.user ? { id: req.user.id, role: req.user.role } : undefined;
    const sessions = await groupsService.listGroupSessions(req.params.id, viewer);
    res.json({ count: sessions.length, sessions });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}

export async function getGroupTournaments(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const viewer = req.user ? { id: req.user.id, role: req.user.role } : undefined;
    const tournaments = await groupsService.listGroupTournaments(req.params.id, viewer);
    res.json({ count: tournaments.length, tournaments });
  } catch (error: unknown) {
    if (!handleGroupServiceError(error, res)) {
      throw error;
    }
  }
}
