import bcrypt from 'bcryptjs';
import { prisma } from '../db.js';
import type {
  CreateGroupInput,
  GroupPaginationInput,
  JoinGroupInput,
  TransferGroupOwnershipInput,
  UpdateGroupInput,
} from '../schemas/groups.schema.js';
import {
  groupBadgeSelect,
  groupChatMessageSelect,
  isUserJoinedGroupMember,
} from './group-activities.service.js';
import {
  formatTournamentListItem,
  tournamentListInclude,
} from './tournaments/tournaments.service.js';

type GroupTransactionClient = Omit<
  typeof prisma,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'
>;

export class GroupServiceError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 403 | 404 | 409
  ) {
    super(message);
    this.name = 'GroupServiceError';
  }
}

export const groupSelect = {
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
      members: { where: { status: 'JOINED' } },
    },
  },
} as const;

async function requireActiveGroupMember(userId: string, groupId: string): Promise<void> {
  const group = await prisma.gameGroup.findUnique({
    where: { id: groupId },
    select: { id: true },
  });

  if (!group) {
    throw new GroupServiceError('Group not found.', 404);
  }

  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
    select: { status: true },
  });

  if (!membership || membership.status !== 'JOINED') {
    throw new GroupServiceError('Only group members can access the group chat.', 403);
  }
}

export async function createGroup(userId: string, input: CreateGroupInput) {
  const passcodeHash = input.passcode ? await bcrypt.hash(input.passcode, 12) : null;

  return prisma.$transaction(async (transaction: GroupTransactionClient) => {
    const group = await transaction.gameGroup.create({
      data: {
        name: input.name,
        description: input.description ?? null,
        visibility: input.visibility,
        passcodeHash,
        ownerId: userId,
      },
      select: groupSelect,
    });

    await transaction.groupMember.create({
      data: {
        groupId: group.id,
        userId,
        role: 'OWNER',
        status: 'JOINED',
      },
    });

    return group;
  });
}

export async function listGroups(input: GroupPaginationInput) {
  const { search, limit, offset } = input;
  const where = {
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

  return { groups, pagination: { total, limit, offset } };
}

export async function listMyGroups(userId: string) {
  return prisma.groupMember.findMany({
    where: { userId, status: 'JOINED' },
    select: {
      role: true,
      joinedAt: true,
      group: { select: groupSelect },
    },
    orderBy: { joinedAt: 'desc' },
  });
}

export async function listGroupMessages(userId: string, groupId: string) {
  await requireActiveGroupMember(userId, groupId);

  const messages = await prisma.groupMessage.findMany({
    where: { groupId },
    select: groupChatMessageSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 100,
  });

  return messages.reverse();
}

export async function createGroupMessage(
  userId: string,
  groupId: string,
  content: string
) {
  await requireActiveGroupMember(userId, groupId);

  return prisma.groupMessage.create({
    data: { groupId, senderId: userId, type: 'TEXT', content },
    select: groupChatMessageSelect,
  });
}

export async function getGroup(id: string) {
  const group = await prisma.gameGroup.findUnique({
    where: { id },
    select: groupSelect,
  });

  if (!group) {
    throw new GroupServiceError('Group not found.', 404);
  }

  return group;
}

export async function updateGroup(userId: string, id: string, input: UpdateGroupInput) {
  const existingGroup = await prisma.gameGroup.findUnique({
    where: { id },
    select: { ownerId: true, visibility: true },
  });

  if (!existingGroup) {
    throw new GroupServiceError('Group not found.', 404);
  }
  if (existingGroup.ownerId !== userId) {
    throw new GroupServiceError('Only the group owner can update this group.', 403);
  }

  const nextVisibility = input.visibility ?? existingGroup.visibility;
  if (nextVisibility === 'PUBLIC' && input.passcode) {
    throw new GroupServiceError('A passcode can only be set for private groups.', 400);
  }
  if (nextVisibility === 'PRIVATE' && existingGroup.visibility === 'PUBLIC' && !input.passcode) {
    throw new GroupServiceError('A new passcode is required when making a group private.', 400);
  }

  const passcodeHash =
    nextVisibility === 'PUBLIC'
      ? null
      : input.passcode
        ? await bcrypt.hash(input.passcode, 12)
        : undefined;

  const isTransitioningToPrivate =
    existingGroup.visibility === 'PUBLIC' && nextVisibility === 'PRIVATE';

  return prisma.$transaction(async (transaction: GroupTransactionClient) => {
    const updatedGroup = await transaction.gameGroup.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        ...(passcodeHash !== undefined ? { passcodeHash } : {}),
      },
      select: groupSelect,
    });

    if (isTransitioningToPrivate) {
      await Promise.all([
        transaction.gameSession.updateMany({
          where: { groupId: id, isPublic: true },
          data: { isPublic: false },
        }),
        transaction.tournament.updateMany({
          where: { groupId: id, isPublic: true },
          data: { isPublic: false },
        }),
      ]);
    }

    return updatedGroup;
  });
}

async function resolveGroupActivityAccess(
  groupId: string,
  viewer?: { id: string; role: string }
): Promise<{ isMemberOrAdmin: boolean }> {
  const group = await prisma.gameGroup.findUnique({
    where: { id: groupId },
    select: { id: true, visibility: true },
  });

  if (!group) {
    throw new GroupServiceError('Group not found.', 404);
  }

  const isMemberOrAdmin =
    viewer?.role === 'ADMIN' ||
    (viewer ? await isUserJoinedGroupMember(viewer.id, groupId) : false);

  if (group.visibility === 'PRIVATE' && !isMemberOrAdmin) {
    throw new GroupServiceError('Only group members can view private group activities.', 403);
  }

  return { isMemberOrAdmin };
}

export async function listGroupSessions(
  groupId: string,
  viewer?: { id: string; role: string }
) {
  const { isMemberOrAdmin } = await resolveGroupActivityAccess(groupId, viewer);

  return prisma.gameSession.findMany({
    where: {
      groupId,
      tournamentMatch: { is: null },
      ...(isMemberOrAdmin ? {} : { isPublic: true }),
    },
    include: {
      game: true,
      group: { select: groupBadgeSelect },
      host: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
        },
      },
      participants: {
        select: {
          id: true,
          userId: true,
          role: true,
          status: true,
        },
      },
      _count: {
        select: {
          participants: true,
        },
      },
    },
    orderBy: { startTime: 'asc' },
  });
}

export async function listGroupTournaments(
  groupId: string,
  viewer?: { id: string; role: string }
) {
  const { isMemberOrAdmin } = await resolveGroupActivityAccess(groupId, viewer);

  const rows = await prisma.tournament.findMany({
    where: {
      groupId,
      ...(isMemberOrAdmin ? {} : { isPublic: true }),
    },
    include: tournamentListInclude,
    orderBy: [{ startTime: 'asc' }, { createdAt: 'desc' }],
  });

  return rows.map(formatTournamentListItem);
}

export async function deleteGroup(userId: string, id: string): Promise<void> {
  const group = await prisma.gameGroup.findUnique({
    where: { id },
    select: { ownerId: true },
  });

  if (!group) {
    throw new GroupServiceError('Group not found.', 404);
  }
  if (group.ownerId !== userId) {
    throw new GroupServiceError('Only the group owner can delete this group.', 403);
  }

  await prisma.gameGroup.delete({ where: { id } });
}

export async function joinGroup(userId: string, id: string, input: JoinGroupInput) {
  const group = await prisma.gameGroup.findUnique({
    where: { id },
    select: { visibility: true, passcodeHash: true },
  });

  if (!group) {
    throw new GroupServiceError('Group not found.', 404);
  }

  if (group.visibility === 'PRIVATE') {
    const isValidPasscode =
      Boolean(group.passcodeHash) &&
      Boolean(input.passcode) &&
      (await bcrypt.compare(input.passcode!, group.passcodeHash!));
    if (!isValidPasscode) {
      throw new GroupServiceError('Unable to join this private group.', 403);
    }
  }

  const existingMembership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: id, userId } },
    select: { status: true },
  });

  if (existingMembership) {
    throw new GroupServiceError('You are already a member of this group.', 409);
  }

  return prisma.groupMember.create({
    data: { groupId: id, userId, role: 'MEMBER', status: 'JOINED' },
    select: { id: true, role: true, status: true, joinedAt: true },
  });
}

export async function leaveGroup(
  userId: string,
  id: string
): Promise<{ groupDeleted: boolean }> {
  return prisma.$transaction(async (transaction: GroupTransactionClient) => {
    const membership = await transaction.groupMember.findUnique({
      where: { groupId_userId: { groupId: id, userId } },
      select: { role: true },
    });

    if (!membership) {
      throw new GroupServiceError('Group membership not found.', 404);
    }

    await transaction.groupMember.delete({
      where: { groupId_userId: { groupId: id, userId } },
    });

    const nextMember = await transaction.groupMember.findFirst({
      where: { groupId: id, status: 'JOINED' },
      orderBy: { joinedAt: 'asc' },
      select: { userId: true },
    });

    if (!nextMember) {
      await transaction.gameGroup.delete({ where: { id } });
      return { groupDeleted: true };
    }

    if (membership.role === 'OWNER') {
      await transaction.gameGroup.update({
        where: { id },
        data: { ownerId: nextMember.userId },
      });
      await transaction.groupMember.update({
        where: { groupId_userId: { groupId: id, userId: nextMember.userId } },
        data: { role: 'OWNER' },
      });
    }

    return { groupDeleted: false };
  });
}

export async function transferGroupOwnership(
  userId: string,
  id: string,
  input: TransferGroupOwnershipInput
): Promise<void> {
  const currentOwner = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: id, userId } },
    select: { role: true },
  });

  if (!currentOwner || currentOwner.role !== 'OWNER') {
    throw new GroupServiceError('Only the group owner can transfer ownership.', 403);
  }
  if (input.userId === userId) {
    throw new GroupServiceError('Ownership must be transferred to another member.', 400);
  }

  const newOwner = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: id, userId: input.userId } },
    select: { status: true },
  });

  if (!newOwner || newOwner.status !== 'JOINED') {
    throw new GroupServiceError('The new owner must be an active group member.', 404);
  }

  await prisma.$transaction([
    prisma.gameGroup.update({ where: { id }, data: { ownerId: input.userId } }),
    prisma.groupMember.update({
      where: { groupId_userId: { groupId: id, userId } },
      data: { role: 'MEMBER' },
    }),
    prisma.groupMember.update({
      where: { groupId_userId: { groupId: id, userId: input.userId } },
      data: { role: 'OWNER' },
    }),
  ]);
}

export async function listGroupMembers(userId: string, id: string) {
  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: id, userId } },
    select: { status: true },
  });

  if (!membership || membership.status !== 'JOINED') {
    throw new GroupServiceError('Only group members can view the member list.', 403);
  }

  return prisma.groupMember.findMany({
    where: { groupId: id, status: 'JOINED' },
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
}

export async function removeMember(userId: string, id: string, memberId: string): Promise<void> {
  const ownerMembership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: id, userId } },
    select: { role: true },
  });

  if (!ownerMembership || ownerMembership.role !== 'OWNER') {
    throw new GroupServiceError('Only the group owner can remove members.', 403);
  }
  if (memberId === userId) {
    throw new GroupServiceError('The group owner cannot remove themselves.', 409);
  }

  const result = await prisma.groupMember.deleteMany({
    where: { groupId: id, userId: memberId },
  });
  if (result.count === 0) {
    throw new GroupServiceError('Group membership not found.', 404);
  }
}
