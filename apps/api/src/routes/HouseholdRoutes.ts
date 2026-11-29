import type { FastifyInstance } from 'fastify';
import {
  createHousehold,
  createInvite,
  getHousehold,
  joinHousehold,
  leaveHousehold,
  listInvites,
  listMembers,
  removeMember,
  revokeInvite,
  transferOwnership,
  updateHousehold,
} from '../controllers/HouseholdController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
  createHouseholdSchema,
  createInviteSchema,
  getHouseholdSchema,
  joinHouseholdSchema,
  leaveHouseholdSchema,
  listInvitesSchema,
  listMembersSchema,
  removeMemberSchema,
  revokeInviteSchema,
  transferOwnershipSchema,
  updateHouseholdSchema,
} from '../middlewares/householdValidation.js';

export async function householdRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authGuard);

  app.get('/', { schema: getHouseholdSchema }, getHousehold);
  app.post('/', { schema: createHouseholdSchema }, createHousehold);
  app.patch('/', { schema: updateHouseholdSchema }, updateHousehold);

  app.get('/members', { schema: listMembersSchema }, listMembers);
  app.delete('/members/:memberId', { schema: removeMemberSchema }, removeMember);
  app.patch('/members/:memberId/transfer-ownership', { schema: transferOwnershipSchema }, transferOwnership);

  app.get('/invites', { schema: listInvitesSchema }, listInvites);
  app.post('/invites', { schema: createInviteSchema }, createInvite);
  app.delete('/invites/:id', { schema: revokeInviteSchema }, revokeInvite);

  app.post('/join', { schema: joinHouseholdSchema }, joinHousehold);
  app.post('/leave', { schema: leaveHouseholdSchema }, leaveHousehold);
}