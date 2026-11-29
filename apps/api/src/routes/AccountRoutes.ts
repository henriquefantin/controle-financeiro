import type { FastifyInstance } from 'fastify';
import {
  archiveAccount,
  createAccount,
  getAccountById,
  listAccounts,
  updateAccount,
} from '../controllers/AccountController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
  archiveAccountSchema,
  createAccountSchema,
  getAccountByIdSchema,
  listAccountsSchema,
  updateAccountSchema,
} from '../middlewares/accountValidation.js';

export async function accountRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authGuard);

  app.get('/', { schema: listAccountsSchema }, listAccounts);
  app.get('/:id', { schema: getAccountByIdSchema }, getAccountById);
  app.post('/', { schema: createAccountSchema }, createAccount);
  app.put('/:id', { schema: updateAccountSchema }, updateAccount);
  app.patch('/:id/archive', { schema: archiveAccountSchema }, archiveAccount);
}