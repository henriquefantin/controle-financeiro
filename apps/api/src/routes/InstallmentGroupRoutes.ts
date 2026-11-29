import type { FastifyInstance } from 'fastify';
import {
    deleteInstallmentGroup,
    getInstallmentGroupById,
    updateInstallmentGroup,
} from '../controllers/TransactionController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
    deleteInstallmentGroupSchema,
    getInstallmentGroupByIdSchema,
    updateInstallmentGroupSchema,
} from '../middlewares/transactionValidation.js';

export async function installmentGroupRoutes(app: FastifyInstance) {
    app.addHook('onRequest', authGuard);

    app.get('/:id', { schema: getInstallmentGroupByIdSchema }, getInstallmentGroupById);
    app.patch('/:id', { schema: updateInstallmentGroupSchema }, updateInstallmentGroup);
    app.delete('/:id', { schema: deleteInstallmentGroupSchema }, deleteInstallmentGroup);
}