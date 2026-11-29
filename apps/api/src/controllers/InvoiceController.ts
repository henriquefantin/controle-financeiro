import type { FastifyReply, FastifyRequest } from 'fastify';
import type {
    InvoiceParams,
    InvoicePaymentParams,
    ListInvoicesQuery,
    PayInvoiceBody,
    UpdateInvoiceStatusBody,
} from '../middlewares/invoiceValidation.js';
import {
    getInvoiceByIdService,
    listInvoicesService,
    payInvoiceService,
    reverseInvoicePaymentService,
    updateInvoiceStatusService,
} from '../services/InvoiceService.js';

export async function listInvoices(
    request: FastifyRequest<{ Querystring: ListInvoicesQuery; }>,
    reply: FastifyReply,
) {
    const result = await listInvoicesService(request.user.sub, request.query);
    return reply.status(200).send(result);
}

export async function getInvoiceById(
    request: FastifyRequest<{ Params: InvoiceParams; }>,
    reply: FastifyReply,
) {
    const invoice = await getInvoiceByIdService(
        request.user.sub,
        request.params.id,
    );
    return reply.status(200).send({ invoice });
}

export async function updateInvoiceStatus(
    request: FastifyRequest<{
        Params: InvoiceParams;
        Body: UpdateInvoiceStatusBody;
    }>,
    reply: FastifyReply,
) {
    const invoice = await updateInvoiceStatusService(
        request.user.sub,
        request.params.id,
        request.body,
    );
    return reply.status(200).send({ invoice });
}

export async function payInvoice(
    request: FastifyRequest<{
        Params: InvoiceParams;
        Body: PayInvoiceBody;
    }>,
    reply: FastifyReply,
) {
    const result = await payInvoiceService(
        request.user.sub,
        request.params.id,
        request.body,
    );
    return reply.status(201).send(result);
}

export async function reverseInvoicePayment(
    request: FastifyRequest<{ Params: InvoicePaymentParams; }>,
    reply: FastifyReply,
) {
    const result = await reverseInvoicePaymentService(
        request.user.sub,
        request.params.id,
        request.params.paymentId,
    );
    return reply.status(200).send(result);
}