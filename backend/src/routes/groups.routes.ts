import { Router } from 'express';
import {
  createGroup,
  createGroupMessage,
  deleteGroup,
  getGroup,
  getGroupMembers,
  getGroupMessages,
  getGroups,
  getGroupSessions,
  getGroupTournaments,
  getMyGroups,
  joinGroup,
  leaveGroup,
  removeMember,
  transferGroupOwnership,
  updateGroup,
} from '../controllers/groups.controller.js';
import { authenticate, optionalAuthenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  createGroupSchema,
  createGroupMessageSchema,
  groupIdParamsSchema,
  groupMemberParamsSchema,
  groupPaginationSchema,
  joinGroupSchema,
  transferGroupOwnershipSchema,
  updateGroupSchema,
} from '../schemas/groups.schema.js';

const router = Router();

router.post('/', authenticate, validate({ body: createGroupSchema }), createGroup);
router.get('/', validate({ query: groupPaginationSchema }), getGroups);
router.get('/my', authenticate, getMyGroups);
router.get('/:id', optionalAuthenticate, validate({ params: groupIdParamsSchema }), getGroup);
router.get(
  '/:id/messages',
  authenticate,
  validate({ params: groupIdParamsSchema }),
  getGroupMessages
);
router.post(
  '/:id/messages',
  authenticate,
  validate({ params: groupIdParamsSchema, body: createGroupMessageSchema }),
  createGroupMessage
);
router.patch(
  '/:id',
  authenticate,
  validate({ params: groupIdParamsSchema, body: updateGroupSchema }),
  updateGroup
);
router.delete('/:id', authenticate, validate({ params: groupIdParamsSchema }), deleteGroup);
router.post(
  '/:id/join',
  authenticate,
  validate({ params: groupIdParamsSchema, body: joinGroupSchema }),
  joinGroup
);
router.post(
  '/:id/leave',
  authenticate,
  validate({ params: groupIdParamsSchema }),
  leaveGroup
);
router.patch(
  '/:id/ownership',
  authenticate,
  validate({ params: groupIdParamsSchema, body: transferGroupOwnershipSchema }),
  transferGroupOwnership
);
router.get(
  '/:id/members',
  authenticate,
  validate({ params: groupIdParamsSchema }),
  getGroupMembers
);
router.delete(
  '/:id/members/:userId',
  authenticate,
  validate({ params: groupMemberParamsSchema }),
  removeMember
);

router.get(
  '/:id/sessions',
  optionalAuthenticate,
  validate({ params: groupIdParamsSchema }),
  getGroupSessions
);
router.get(
  '/:id/tournaments',
  optionalAuthenticate,
  validate({ params: groupIdParamsSchema }),
  getGroupTournaments
);

export default router;
