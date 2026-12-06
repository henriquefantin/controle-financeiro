import fastify from 'fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyJwt from '@fastify/jwt';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import { jsonSchemaTransform, serializerCompiler, validatorCompiler, } from 'fastify-type-provider-zod';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { router } from './routes/Router.js';
export function buildApp() {
    const app = fastify({
        logger: env.NODE_ENV === 'development',
        trustProxy: true,
    });
    // Conecta o Zod como validador de entrada e serializador de saída
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    // CORS, Cookies e JWT
    app.register(fastifyCors, {
        origin: env.FRONTEND_URL,
        credentials: true,
        methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    });
    app.register(fastifyCookie);
    app.register(fastifyJwt, {
        secret: env.JWT_SECRET,
    });
    // Documentação automática OpenAPI + Swagger UI
    app.register(fastifySwagger, {
        openapi: {
            info: {
                title: 'Controle Financeiro API',
                description: 'API REST de controle financeiro pessoal e familiar.',
                version: '1.0.0',
            },
            components: {
                securitySchemes: {
                    bearerAuth: {
                        type: 'http',
                        scheme: 'bearer',
                        bearerFormat: 'JWT',
                    },
                },
            },
        },
        transform: jsonSchemaTransform,
    });
    app.register(fastifySwaggerUi, {
        routePrefix: '/docs',
    });
    // Rotas centralizadas
    app.register(router);
    // Tratamento global de erros (validação Zod + erros internos)
    app.setErrorHandler(errorHandler);
    return app;
}
//# sourceMappingURL=app.js.map