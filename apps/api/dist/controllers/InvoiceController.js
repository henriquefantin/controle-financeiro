import { getInvoiceByIdService, listInvoicesService, payInvoiceService, reverseInvoicePaymentService, updateInvoiceStatusService, } from '../services/InvoiceService.js';
export async function listInvoices(request, reply) {
    const result = await listInvoicesService(request.user.sub, request.query);
    return reply.status(200).send(result);
}
export async function getInvoiceById(request, reply) {
    const invoice = await getInvoiceByIdService(request.user.sub, request.params.id);
    return reply.status(200).send({ invoice });
}
export async function updateInvoiceStatus(request, reply) {
    const invoice = await updateInvoiceStatusService(request.user.sub, request.params.id, request.body);
    return reply.status(200).send({ invoice });
}
export async function payInvoice(request, reply) {
    const result = await payInvoiceService(request.user.sub, request.params.id, request.body);
    return reply.status(201).send(result);
}
export async function reverseInvoicePayment(request, reply) {
    const result = await reverseInvoicePaymentService(request.user.sub, request.params.id, request.params.paymentId);
    return reply.status(200).send(result);
}
//# sourceMappingURL=InvoiceController.js.map