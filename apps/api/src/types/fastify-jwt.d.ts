import '@fastify/jwt';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      sub: string;
      householdId: string | null;
    };
    user: {
      sub: string;
      householdId: string | null;
    };
  }
}