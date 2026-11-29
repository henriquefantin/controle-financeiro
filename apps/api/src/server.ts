import { buildApp } from './app.js';
import { env } from './config/env.js';

const app = buildApp();

app
    .listen({
        port: env.PORT,
        host: '0.0.0.0',
    })
    .then(() => {
        console.log(`API rodando em http://localhost:${env.PORT}`);
        console.log(`Swagger UI disponível em http://localhost:${env.PORT}/docs`);
    })
    .catch((err) => {
        app.log.error(err);
        process.exit(1);
    });