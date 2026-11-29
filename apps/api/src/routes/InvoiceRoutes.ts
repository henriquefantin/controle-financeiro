import type { FastifyInstance } from 'fastify';
import {
    getInvoiceById,
    listInvoices,
    payInvoice,
    reverseInvoicePayment,
    updateInvoiceStatus,
} from '../controllers/InvoiceController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
    getInvoiceByIdSchema,
    listInvoicesSchema,
    payInvoiceSchema,
    reverseInvoicePaymentSchema,
    updateInvoiceStatusSchema,
} from '../middlewares/invoiceValidation.js';

export async function invoiceRoutes(app: FastifyInstance) {
    app.addHook('onRequest', authGuard);

    app.get('/', { schema: listInvoicesSchema }, listInvoices);
    app.get('/:id', { schema: getInvoiceByIdSchema }, getInvoiceById);
    app.patch('/:id/status', { schema: updateInvoiceStatusSchema }, updateInvoiceStatus);
    app.post('/:id/pay', { schema: payInvoiceSchema }, payInvoice);
    app.delete(
        '/:id/payments/:paymentId',
        { schema: reverseInvoicePaymentSchema },
        reverseInvoicePayment,
    );
}