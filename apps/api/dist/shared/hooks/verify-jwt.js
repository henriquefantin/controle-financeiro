export async function verifyJwt(request, reply) {
    try {
        await request.jwtVerify();
    }
    catch {
        return reply.status(401).send({
            message: 'Não autorizado. Token ausente ou inválido.',
        });
    }
}
//# sourceMappingURL=verify-jwt.js.map