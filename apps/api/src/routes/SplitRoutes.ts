import type { FastifyInstance } from 'fastify';
import {
    createInstallmentGroupSplits,
    createSplit,
    deleteSplit,
    getSplitById,
    listSplits,
    updateSplit,
    updateSplitStatus,
} from '../controllers/SplitController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
    createInstallmentGroupSplitsSchema,
    createSplitSchema,
    deleteSplitSchema,
    getSplitByIdSchema,
    listSplitsSchema,
    updateSplitSchema,
    updateSplitStatusSchema,
} from '../middlewares/splitValidation.js';

export async function splitRoutes(app: FastifyInstance) {
    app.addHook('onRequest', authGuard);

    app.get('/', { schema: listSplitsSchema }, listSplits);
    app.get('/:id', { schema: getSplitByIdSchema }, getSplitById);
    app.post('/', { schema: createSplitSchema }, createSplit);
    app.post('/installment-group/:groupId', { schema: createInstallmentGroupSplitsSchema }, createInstallmentGroupSplits);
    app.put('/:id', { schema: updateSplitSchema }, updateSplit);
    app.patch('/:id/status', { schema: updateSplitStatusSchema }, updateSplitStatus);
    app.delete('/:id', { schema: deleteSplitSchema }, deleteSplit);
}