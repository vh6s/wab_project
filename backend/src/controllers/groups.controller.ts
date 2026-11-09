import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../db.js';
import type {
  CreateGroupInput,
  JoinGroupInput,
  TransferGroupOwnershipInput,
  UpdateGroupInput,
} from '../schemas/groups.schema.js';
import { groupPaginationSchema } from '../schemas/groups.schema.js';

const groupSelect = {
  id: true,
  name: true,
  description: true,
  visibility: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  owner: {
    select: {
      id: true,
      username: true,
      avatarUrl: true,
    },
  },
  _count: {
    select: {
      members: true,
    },
  },
} as const;

export async function createGroup(
  req: Request<{}, {}, CreateGroupInput>,
  res: Response
): Promise<void> {
  const { name, description, visibility, passcode } = req.body;
  const passcodeHash = passcode ? await bcrypt.hash(passcode, 12) : null;

  const group = await prisma.$transaction(async (transaction) => {
    const createdGroup = await transaction.gameGroup.create({
      data: {
        name,
        description: description ?? null,
        visibility,
        passcodeHash,
        ownerId: req.user!.id,
      },
      select: groupSelect,
    });

    await transaction.groupMember.create({
      data: {
        groupId: createdGroup.id,
        userId: req.user!.id,
        role: 'OWNER',
        status: 'JOINED',
      },
    });

    return createdGroup;
  });

  res.status(201).json({ message: 'Group created successfully.', group });
}

export async function getGroups(req: Request, res: Response): Promise<void> {
  const { search, limit, offset } = groupPaginationSchema.parse(req.query);
  const where = {
    visibility: 'PUBLIC' as const,
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { description: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [groups, total] = await Promise.all([
    prisma.gameGroup.findMany({
      where,
      select: groupSelect,
      orderBy: { createdAt: 'desc' },
      skip: offset,
      take: limit,
    }),
    prisma.gameGroup.count({ where }),
  ]);

  res.json({
    groups,
    pagination: { total, limit, offset },
  });
}

export async function getMyGroups(req: Request, res: Response): Promise<void> {
  const memberships = await prisma.groupMember.findMany({
    where: { userId: req.user!.id, status: 'JOINED' },
    select: {
      role: true,
      joinedAt: true,
      group: { select: groupSelect },
    },
    orderBy: { joinedAt: 'desc' },
  });

  res.json({ groups: memberships });
}

export async function getGroup(req: Request<{ id: string }>, res: Response): Promise<void> {
  const group = await prisma.gameGroup.findUnique({
    where: { id: req.params.id },
    select: groupSelect,
  });

  if (!group) {
    res.status(404).json({ error: 'Group not found.' });
    return;
  }

  res.json({ group });
}

export async function updateGroup(
  req: Request<{ id: string }, {}, UpdateGroupInput>,
  res: Response
): Promise<void> {
  const existingGroup = await prisma.gameGroup.findUnique({
    where: { id: req.params.id },
    select: { ownerId: true, visibility: true },
  });

  if (!existingGroup) {
    res.status(404).json({ error: 'Group not found.' });
    return;
  }
  if (existingGroup.ownerId !== req.user!.id) {
    res.status(403).json({ error: 'Only the group owner can update this group.' });
    return;
  }

  const { name, description, visibility, passcode } = req.body;
  const nextVisibility = visibility ?? existingGroup.visibility;
  const passcodeHash =
    nextVisibility === 'PUBLIC'
      ? null
      : passcode
        ? await bcrypt.hash(passcode, 12)
        : undefined;

  const group = await prisma.gameGroup.update({
    where: { id: req.params.id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(visibility !== undefined ? { visibility } : {}),
      ...(passcodeHash !== undefined ? { passcodeHash } : {}),
    },
    select: groupSelect,
  });

  res.json({ message: 'Group updated successfully.', group });
}

export async function deleteGroup(req: Request<{ id: string }>, res: Response): Promise<void> {
  const group = await prisma.gameGroup.findUnique({
    where: { id: req.params.id },
    select: { ownerId: true },
  });

  if (!group) {
    res.status(404).json({ error: 'Group not found.' });
    return;
  }
  if (group.ownerId !== req.user!.id) {
    res.status(403).json({ error: 'Only the group owner can delete this group.' });
    return;
  }

  await prisma.gameGroup.delete({ where: { id: req.params.id } });
  res.json({ message: 'Group deleted successfully.' });
}

export async function joinGroup(
  req: Request<{ id: string }, {}, JoinGroupInput>,
  res: Response
): Promise<void> {
  const group = await prisma.gameGroup.findUnique({
    where: { id: req.params.id },
    select: { visibility: true, passcodeHash: true },
  });

  if (!group) {
    res.status(404).json({ error: 'Group not found.' });
    return;
  }

  if (group.visibility === 'PRIVATE') {
    const isValidPasscode =
      Boolean(group.passcodeHash) &&
      Boolean(req.body.passcode) &&
      (await bcrypt.compare(req.body.passcode!, group.passcodeHash!));
    if (!isValidPasscode) {
      res.status(403).json({ error: 'Unable to join this private group.' });
      return;
    }
  }

  const existingMembership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: req.params.id, userId: req.user!.id } },
    select: { status: true },
  });

  if (existingMembership) {
    res.status(409).json({ error: 'You are already a member of this group.' });
    return;
  }

  const membership = await prisma.groupMember.create({
    data: {
      groupId: req.params.id,
      userId: req.user!.id,
      role: 'MEMBER',
      status: 'JOINED',
    },
    select: { id: true, role: true, status: true, joinedAt: true },
  });

  res.status(201).json({ message: 'Joined group successfully.', membership });
}

export async function leaveGroup(req: Request<{ id: string }>, res: Response): Promise<void> {
  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: req.params.id, userId: req.user!.id } },
    select: { role: true },
  });

  if (!membership) {
    res.status(404).json({ error: 'Group membership not found.' });
    return;
  }
  if (membership.role === 'OWNER') {
    res.status(409).json({ error: 'The group owner must delete the group or transfer ownership.' });
    return;
  }

  await prisma.groupMember.delete({
    where: { groupId_userId: { groupId: req.params.id, userId: req.user!.id } },
  });
  res.json({ message: 'Left group successfully.' });
}

export async function transferGroupOwnership(
  req: Request<{ id: string }, {}, TransferGroupOwnershipInput>,
  res: Response
): Promise<void> {
  const currentOwner = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: req.params.id, userId: req.user!.id } },
    select: { role: true },
  });

  if (!currentOwner || currentOwner.role !== 'OWNER') {
    res.status(403).json({ error: 'Only the group owner can transfer ownership.' });
    return;
  }
  if (req.body.userId === req.user!.id) {
    res.status(400).json({ error: 'Ownership must be transferred to another member.' });
    return;
  }

  const newOwner = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: req.params.id, userId: req.body.userId } },
    select: { status: true },
  });

  if (!newOwner || newOwner.status !== 'JOINED') {
    res.status(404).json({ error: 'The new owner must be an active group member.' });
    return;
  }

  await prisma.$transaction([
    prisma.gameGroup.update({
      where: { id: req.params.id },
      data: { ownerId: req.body.userId },
    }),
    prisma.groupMember.update({
      where: { groupId_userId: { groupId: req.params.id, userId: req.user!.id } },
      data: { role: 'MEMBER' },
    }),
    prisma.groupMember.update({
      where: { groupId_userId: { groupId: req.params.id, userId: req.body.userId } },
      data: { role: 'OWNER' },
    }),
  ]);

  res.json({ message: 'Group ownership transferred successfully.' });
}

export async function getGroupMembers(req: Request<{ id: string }>, res: Response): Promise<void> {
  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: req.params.id, userId: req.user!.id } },
    select: { status: true },
  });

  if (!membership || membership.status !== 'JOINED') {
    res.status(403).json({ error: 'Only group members can view the member list.' });
    return;
  }

  const members = await prisma.groupMember.findMany({
    where: { groupId: req.params.id, status: 'JOINED' },
    select: {
      id: true,
      userId: true,
      role: true,
      status: true,
      joinedAt: true,
      user: { select: { id: true, username: true, avatarUrl: true } },
    },
    orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
  });

  res.json({ members });
}

export async function removeMember(
  req: Request<{ id: string; userId: string }>,
  res: Response
): Promise<void> {
  const ownerMembership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: req.params.id, userId: req.user!.id } },
    select: { role: true },
  });

  if (!ownerMembership || ownerMembership.role !== 'OWNER') {
    res.status(403).json({ error: 'Only the group owner can remove members.' });
    return;
  }
  if (req.params.userId === req.user!.id) {
    res.status(409).json({ error: 'The group owner cannot remove themselves.' });
    return;
  }

  const result = await prisma.groupMember.deleteMany({
    where: { groupId: req.params.id, userId: req.params.userId },
  });
  if (result.count === 0) {
    res.status(404).json({ error: 'Group membership not found.' });
    return;
  }

  res.json({ message: 'Member removed successfully.' });
}
