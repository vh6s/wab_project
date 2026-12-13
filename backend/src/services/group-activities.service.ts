import type { GroupVisibility } from '@prisma/client';
import { prisma } from '../db.js';
import { getIO } from '../realtime/socket.js';
import { createNotifications } from './notifications.service.js';

export const groupBadgeSelect = {
  id: true,
  name: true,
  visibility: true,
} as const;

export const groupChatMessageSelect = {
  id: true,
  groupId: true,
  senderId: true,
  type: true,
  content: true,
  sessionId: true,
  tournamentId: true,
  createdAt: true,
  sender: {
    select: {
      id: true,
      username: true,
      avatarUrl: true,
    },
  },
  session: {
    select: {
      id: true,
      title: true,
      startTime: true,
      status: true,
      game: {
        select: {
          id: true,
          title: true,
        },
      },
    },
  },
  tournament: {
    select: {
      id: true,
      title: true,
      startTime: true,
      status: true,
      game: {
        select: {
          id: true,
          title: true,
        },
      },
    },
  },
} as const;

export interface GroupSummary {
  id: string;
  name: string;
  visibility: GroupVisibility;
}

export type ResolveGroupCreationResult =
  | { ok: true; group: GroupSummary; effectiveIsPublic: boolean }
  | { ok: false; status: 403 | 404; error: string };

/**
 * Verifies that a target group exists and that the acting user is a JOINED member.
 * Forces `effectiveIsPublic = false` when the group is PRIVATE.
 */
export async function resolveGroupForEventCreation(
  userId: string,
  groupId: string,
  requestedIsPublic: boolean
): Promise<ResolveGroupCreationResult> {
  const group = await prisma.gameGroup.findUnique({
    where: { id: groupId },
    select: groupBadgeSelect,
  });

  if (!group) {
    return { ok: false, status: 404, error: 'Selected gaming group does not exist.' };
  }

  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
    select: { status: true },
  });

  if (!membership || membership.status !== 'JOINED') {
    return {
      ok: false,
      status: 403,
      error: 'Only joined members of the group can create events for this group.',
    };
  }

  const effectiveIsPublic = group.visibility === 'PRIVATE' ? false : requestedIsPublic;
  return { ok: true, group, effectiveIsPublic };
}

export type GroupEventAccessResult =
  | { allowed: true }
  | {
      allowed: false;
      status: 403 | 404;
      error: string;
      code?: 'GROUP_MEMBERS_ONLY';
      group?: { id: string; name: string };
    };

/**
 * Enforces visibility and membership rules for a group-linked session or tournament.
 * - Open events in a PUBLIC group are accessible to everyone.
 * - Restricted events in a PUBLIC group return a structured 403 gate so non-members can join the group.
 * - Events in a PRIVATE group return a generic 404 to non-members so private groups never leak.
 */
export async function checkGroupEventAccess(params: {
  group: GroupSummary | null;
  isPublic: boolean;
  userId?: string | undefined;
  userRole?: string | undefined;
  isParticipant?: boolean | undefined;
  notFoundMessage: string;
}): Promise<GroupEventAccessResult> {
  const { group, isPublic, userId, userRole, isParticipant, notFoundMessage } = params;

  if (!group) {
    return { allowed: true };
  }

  if (group.visibility === 'PUBLIC' && isPublic) {
    return { allowed: true };
  }

  if (userRole === 'ADMIN' || isParticipant) {
    return { allowed: true };
  }

  if (userId) {
    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: group.id, userId } },
      select: { status: true },
    });
    if (membership?.status === 'JOINED') {
      return { allowed: true };
    }
  }

  if (group.visibility === 'PRIVATE') {
    return {
      allowed: false,
      status: 404,
      error: notFoundMessage,
    };
  }

  return {
    allowed: false,
    status: 403,
    error: 'This event is available only to members of the group.',
    code: 'GROUP_MEMBERS_ONLY',
    group: {
      id: group.id,
      name: group.name,
    },
  };
}

export async function getUserJoinedGroupIds(userId: string): Promise<string[]> {
  const memberships = await prisma.groupMember.findMany({
    where: { userId, status: 'JOINED' },
    select: { groupId: true },
  });
  return memberships.map((item) => item.groupId);
}

export async function isUserJoinedGroupMember(userId: string, groupId: string): Promise<boolean> {
  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
    select: { status: true },
  });
  return membership?.status === 'JOINED';
}

export async function announceGroupSessionCreated(params: {
  groupId: string;
  groupName: string;
  creatorId: string;
  creatorUsername: string;
  sessionId: string;
  sessionTitle: string;
  gameTitle: string;
}): Promise<void> {
  const {
    groupId,
    groupName,
    creatorId,
    creatorUsername,
    sessionId,
    sessionTitle,
    gameTitle,
  } = params;

  const content = `${creatorUsername} založil/a nový herní stůl „${sessionTitle}“ (${gameTitle}).`;

  const [chatMessage, otherMembers] = await Promise.all([
    prisma.groupMessage.create({
      data: {
        groupId,
        senderId: creatorId,
        type: 'SESSION_CREATED',
        content,
        sessionId,
      },
      select: groupChatMessageSelect,
    }),
    prisma.groupMember.findMany({
      where: {
        groupId,
        status: 'JOINED',
        userId: { not: creatorId },
      },
      select: { userId: true },
    }),
  ]);

  getIO()?.to(`group:${groupId}`).emit('group:chat:newMessage', chatMessage);

  if (otherMembers.length > 0) {
    await createNotifications(
      otherMembers.map((member) => ({
        userId: member.userId,
        type: 'GROUP_SESSION_CREATED' as const,
        title: `Nový herní stůl ve skupině ${groupName}`,
        message: content,
        groupId,
        sessionId,
      }))
    );
  }
}

export async function announceGroupTournamentCreated(params: {
  groupId: string;
  groupName: string;
  creatorId: string;
  creatorUsername: string;
  tournamentId: string;
  tournamentTitle: string;
  gameTitle: string;
}): Promise<void> {
  const {
    groupId,
    groupName,
    creatorId,
    creatorUsername,
    tournamentId,
    tournamentTitle,
    gameTitle,
  } = params;

  const content = `${creatorUsername} vytvořil/a nový turnaj „${tournamentTitle}“ (${gameTitle}).`;

  const [chatMessage, otherMembers] = await Promise.all([
    prisma.groupMessage.create({
      data: {
        groupId,
        senderId: creatorId,
        type: 'TOURNAMENT_CREATED',
        content,
        tournamentId,
      },
      select: groupChatMessageSelect,
    }),
    prisma.groupMember.findMany({
      where: {
        groupId,
        status: 'JOINED',
        userId: { not: creatorId },
      },
      select: { userId: true },
    }),
  ]);

  getIO()?.to(`group:${groupId}`).emit('group:chat:newMessage', chatMessage);

  if (otherMembers.length > 0) {
    await createNotifications(
      otherMembers.map((member) => ({
        userId: member.userId,
        type: 'GROUP_TOURNAMENT_CREATED' as const,
        title: `Nový turnaj ve skupině ${groupName}`,
        message: content,
        groupId,
        tournamentId,
      }))
    );
  }
}
