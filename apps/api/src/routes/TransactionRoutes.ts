import type { FastifyInstance } from 'fastify';
import {
    createTransaction,
    deleteTransaction,
    getTransactionById,
    listTransactions,
    updateTransaction,
    updateTransactionStatus,
} from '../controllers/TransactionController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
    createTransactionSchema,
    deleteTransactionSchema,
    getTransactionByIdSchema,
    listTransactionsSchema,
    updateTransactionSchema,
    updateTransactionStatusSchema,
} from '../middlewares/transactionValidation.js';

export async function transactionRoutes(app: FastifyInstance) {
    app.addHook('onRequest', authGuard);

    app.get('/', { schema: listTransactionsSchema }, listTransactions);
    app.get('/:id', { schema: getTransactionByIdSchema }, getTransactionById);
    app.post('/', { schema: createTransactionSchema }, createTransaction);
    app.put('/:id', { schema: updateTransactionSchema }, updateTransaction);
    app.patch(
        '/:id/status',
        { schema: updateTransactionStatusSchema },
        updateTransactionStatus,
    );
    app.delete('/:id', { schema: deleteTransactionSchema }, deleteTransaction);
}