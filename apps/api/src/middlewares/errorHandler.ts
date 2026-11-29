import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { AppError } from '../errors/AppError.js';

export function errorHandler(
    error: FastifyError,
    request: FastifyRequest,
    reply: FastifyReply,
) {
    if (hasZodFastifySchemaValidationErrors(error)) {
        return reply.status(400).send({
            message: 'Erro de validação nos dados enviados.',
            errors: error.validation.map((issue) => ({
                field: issue.instancePath.replace(/^\//, ''),
                message: issue.message ?? 'Valor inválido.',
            })),
        });
    }

    if (error instanceof AppError) {
        return reply.status(error.statusCode).send({
            message: error.message,
        });
    }

    request.log.error(error);

    return reply.status(500).send({
        message: 'Erro interno do servidor.',
    });
}