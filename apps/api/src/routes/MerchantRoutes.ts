import type { FastifyInstance } from 'fastify';
import {
    archiveMerchant,
    createMerchant,
    getMerchantById,
    listMerchants,
    updateMerchant,
} from '../controllers/MerchantController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
    archiveMerchantSchema,
    createMerchantSchema,
    getMerchantByIdSchema,
    listMerchantsSchema,
    updateMerchantSchema,
} from '../middlewares/merchantValidation.js';

export async function merchantRoutes(app: FastifyInstance) {
    app.addHook('onRequest', authGuard);

    app.get('/', { schema: listMerchantsSchema }, listMerchants);
    app.get('/:id', { schema: getMerchantByIdSchema }, getMerchantById);
    app.post('/', { schema: createMerchantSchema }, createMerchant);
    app.put('/:id', { schema: updateMerchantSchema }, updateMerchant);
    app.patch('/:id/archive', { schema: archiveMerchantSchema }, archiveMerchant);
}