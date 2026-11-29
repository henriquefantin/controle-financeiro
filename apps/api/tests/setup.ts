import { vi } from 'vitest';

process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test_db';
process.env.JWT_SECRET ??= 'vitest-jwt-secret-key-with-at-least-32-chars';
process.env.NODE_ENV ??= 'test';

const createModelMock = () => ({
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    create: vi.fn(),
    createMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
    count: vi.fn(),
    aggregate: vi.fn(),
    groupBy: vi.fn(),
});

const prismaMock = {
    user: createModelMock(),
    household: createModelMock(),
    householdInvite: createModelMock(),
    account: createModelMock(),
    creditCardInvoice: createModelMock(),
    category: createModelMock(),
    subcategory: createModelMock(),
    merchant: createModelMock(),
    installmentGroup: createModelMock(),
    recurringRule: createModelMock(),
    transaction: createModelMock(),
    transactionSplit: createModelMock(),
    budget: createModelMock(),
    $transaction: vi.fn(),
};

vi.mock('../src/config/prisma.js', () => ({
    prisma: prismaMock,
}));