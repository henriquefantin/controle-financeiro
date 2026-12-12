import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
    throw new Error('DATABASE_URL não definida no arquivo .env');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

// ==================== CONFIGURAÇÃO DA CONTA DEMO ====================

const DEMO_USER = {
    name: 'Alex Silva (Demo)',
    email: (process.env.DEMO_USER_EMAIL ?? 'demo@controlefinanceiro.app').trim().toLowerCase(),
    password: process.env.DEMO_USER_PASSWORD ?? 'Demo@2026',
};

type AccountType = 'CHECKING' | 'CASH' | 'CREDIT_CARD' | 'SAVINGS';
type CostNature = 'FIXED' | 'VARIABLE' | 'SUBSCRIPTION' | 'SEASONAL';

const SEED_ACCOUNTS: Array<{
    name: string;
    type: AccountType;
    closingDay?: number;
    dueDay?: number;
    creditLimitCents?: number;
    initialBalanceCents?: number;
}> = [
        { name: 'Conta Principal', type: 'CHECKING', initialBalanceCents: 425000 },
        { name: 'Reserva de Emergência', type: 'SAVINGS', initialBalanceCents: 1250000 },
        { name: 'Carteira', type: 'CASH', initialBalanceCents: 35000 },
        { name: 'Cartão Platinum', type: 'CREDIT_CARD', closingDay: 10, dueDay: 18, creditLimitCents: 850000 },
        { name: 'Cartão Digital', type: 'CREDIT_CARD', closingDay: 15, dueDay: 25, creditLimitCents: 350000 },
    ];

const SEED_CATEGORIES: Array<{
    name: string;
    type: 'INCOME' | 'EXPENSE';
    color: string;
    icon: string;
    subcategories: string[];
}> = [
        {
            name: 'Receitas',
            type: 'INCOME',
            color: '#10b981',
            icon: 'wallet',
            subcategories: ['Salário', 'Freelance', 'Rendimentos'],
        },
        {
            name: 'Moradia',
            type: 'EXPENSE',
            color: '#3b82f6',
            icon: 'home',
            subcategories: ['Aluguel', 'Condomínio', 'Energia', 'Internet', 'Manutenção'],
        },
        {
            name: 'Alimentação',
            type: 'EXPENSE',
            color: '#f97316',
            icon: 'utensils',
            subcategories: ['Supermercado', 'Restaurantes', 'Delivery', 'Cafeteria'],
        },
        {
            name: 'Transporte',
            type: 'EXPENSE',
            color: '#ef4444',
            icon: 'car',
            subcategories: ['Combustível', 'Apps de Mobilidade', 'Seguro Auto', 'Manutenção'],
        },
        {
            name: 'Assinaturas',
            type: 'EXPENSE',
            color: '#8b5cf6',
            icon: 'repeat',
            subcategories: ['Streaming', 'Softwares e IA', 'Clube de Benefícios'],
        },
        {
            name: 'Saúde & Bem-Estar',
            type: 'EXPENSE',
            color: '#ec4899',
            icon: 'heart-pulse',
            subcategories: ['Academia', 'Farmácia', 'Consultas'],
        },
        {
            name: 'Compras & Lazer',
            type: 'EXPENSE',
            color: '#eab308',
            icon: 'shopping-bag',
            subcategories: ['Eletrônicos', 'Vestuário', 'Casa e Decoração', 'Entretenimento'],
        },
        {
            name: 'Educação',
            type: 'EXPENSE',
            color: '#06b6d4',
            icon: 'graduation-cap',
            subcategories: ['Cursos', 'Livros'],
        },
    ];

const SEED_MERCHANTS: Array<[string, string?, string?]> = [
    ['Supermercado Central', 'Alimentação', 'Supermercado'],
    ['Empório Fresco', 'Alimentação', 'Supermercado'],
    ['Bistrô da Esquina', 'Alimentação', 'Restaurantes'],
    ['Restaurante Sabor', 'Alimentação', 'Restaurantes'],
    ['App Delivery', 'Alimentação', 'Delivery'],
    ['Pizzaria Forno', 'Alimentação', 'Delivery'],
    ['Café Grão Nobre', 'Alimentação', 'Cafeteria'],
    ['Posto Avenida', 'Transporte', 'Combustível'],
    ['Uber / 99', 'Transporte', 'Apps de Mobilidade'],
    ['AutoCenter Sul', 'Transporte', 'Manutenção'],
    ['FibraNet', 'Moradia', 'Internet'],
    ['StreamFlix', 'Assinaturas', 'Streaming'],
    ['MusicPlus', 'Assinaturas', 'Streaming'],
    ['CloudAI Pro', 'Assinaturas', 'Softwares e IA'],
    ['Clube Prime', 'Assinaturas', 'Clube de Benefícios'],
    ['Academia Movimento', 'Saúde & Bem-Estar', 'Academia'],
    ['Farmácia Bem-Estar', 'Saúde & Bem-Estar', 'Farmácia'],
    ['Clínica Vida', 'Saúde & Bem-Estar', 'Consultas'],
    ['TechStore', 'Compras & Lazer', 'Eletrônicos'],
    ['Moda Urbana', 'Compras & Lazer', 'Vestuário'],
    ['Casa & Design', 'Compras & Lazer', 'Casa e Decoração'],
    ['CinePark', 'Compras & Lazer', 'Entretenimento'],
    ['Plataforma Dev', 'Educação', 'Cursos'],
    ['Livraria Horizonte', 'Educação', 'Livros'],
    ['Marketplace Online'],
];

const SEED_RECURRING_RULES: Array<{
    key: string;
    description: string;
    account: string;
    category: string;
    subcategory: string;
    merchant?: string;
    type: 'INCOME' | 'EXPENSE';
    costNature: CostNature;
    expectedAmountCents: number;
    isVariableAmount: boolean;
    dayOfMonth: number;
    startDate: string;
    cancelReminderDate?: string;
    isActive: boolean;
}> = [
        {
            key: 'salario',
            description: 'Salário Mensal',
            account: 'Conta Principal',
            category: 'Receitas',
            subcategory: 'Salário',
            type: 'INCOME',
            costNature: 'FIXED',
            expectedAmountCents: 780000,
            isVariableAmount: false,
            dayOfMonth: 5,
            startDate: '2026-01-01',
            isActive: true,
        },
        {
            key: 'aluguel',
            description: 'Aluguel Apartamento',
            account: 'Conta Principal',
            category: 'Moradia',
            subcategory: 'Aluguel',
            type: 'EXPENSE',
            costNature: 'FIXED',
            expectedAmountCents: 185000,
            isVariableAmount: false,
            dayOfMonth: 5,
            startDate: '2026-01-01',
            isActive: true,
        },
        {
            key: 'condominio',
            description: 'Condomínio',
            account: 'Conta Principal',
            category: 'Moradia',
            subcategory: 'Condomínio',
            type: 'EXPENSE',
            costNature: 'FIXED',
            expectedAmountCents: 42000,
            isVariableAmount: false,
            dayOfMonth: 10,
            startDate: '2026-01-01',
            isActive: true,
        },
        {
            key: 'energia',
            description: 'Energia Elétrica',
            account: 'Conta Principal',
            category: 'Moradia',
            subcategory: 'Energia',
            type: 'EXPENSE',
            costNature: 'FIXED',
            expectedAmountCents: 18500,
            isVariableAmount: true,
            dayOfMonth: 15,
            startDate: '2026-01-01',
            isActive: true,
        },
        {
            key: 'internet',
            description: 'Internet Fibra 500Mb',
            account: 'Conta Principal',
            category: 'Moradia',
            subcategory: 'Internet',
            merchant: 'FibraNet',
            type: 'EXPENSE',
            costNature: 'FIXED',
            expectedAmountCents: 11990,
            isVariableAmount: false,
            dayOfMonth: 15,
            startDate: '2026-01-01',
            isActive: true,
        },
        {
            key: 'seguro_auto',
            description: 'Seguro Auto',
            account: 'Conta Principal',
            category: 'Transporte',
            subcategory: 'Seguro Auto',
            type: 'EXPENSE',
            costNature: 'FIXED',
            expectedAmountCents: 18900,
            isVariableAmount: false,
            dayOfMonth: 20,
            startDate: '2026-01-01',
            isActive: true,
        },
        {
            key: 'academia',
            description: 'Academia Movimento',
            account: 'Cartão Digital',
            category: 'Saúde & Bem-Estar',
            subcategory: 'Academia',
            merchant: 'Academia Movimento',
            type: 'EXPENSE',
            costNature: 'SUBSCRIPTION',
            expectedAmountCents: 14990,
            isVariableAmount: false,
            dayOfMonth: 8,
            startDate: '2026-01-01',
            isActive: true,
        },
        {
            key: 'streamflix',
            description: 'StreamFlix 4K',
            account: 'Cartão Digital',
            category: 'Assinaturas',
            subcategory: 'Streaming',
            merchant: 'StreamFlix',
            type: 'EXPENSE',
            costNature: 'SUBSCRIPTION',
            expectedAmountCents: 5590,
            isVariableAmount: false,
            dayOfMonth: 10,
            startDate: '2026-01-01',
            isActive: true,
        },
        {
            key: 'musicplus',
            description: 'MusicPlus Duo',
            account: 'Cartão Digital',
            category: 'Assinaturas',
            subcategory: 'Streaming',
            merchant: 'MusicPlus',
            type: 'EXPENSE',
            costNature: 'SUBSCRIPTION',
            expectedAmountCents: 2790,
            isVariableAmount: false,
            dayOfMonth: 12,
            startDate: '2026-01-01',
            isActive: true,
        },
        {
            key: 'cloudai',
            description: 'CloudAI Pro',
            account: 'Cartão Digital',
            category: 'Assinaturas',
            subcategory: 'Softwares e IA',
            merchant: 'CloudAI Pro',
            type: 'EXPENSE',
            costNature: 'SUBSCRIPTION',
            expectedAmountCents: 10500,
            isVariableAmount: false,
            dayOfMonth: 14,
            startDate: '2026-08-01',
            cancelReminderDate: '2027-01-15',
            isActive: true,
        },
        {
            key: 'clube_prime',
            description: 'Clube Prime',
            account: 'Cartão Digital',
            category: 'Assinaturas',
            subcategory: 'Clube de Benefícios',
            merchant: 'Clube Prime',
            type: 'EXPENSE',
            costNature: 'SUBSCRIPTION',
            expectedAmountCents: 1990,
            isVariableAmount: false,
            dayOfMonth: 15,
            startDate: '2026-01-01',
            isActive: true,
        },
    ];

// ==================== HELPERS ====================

const pad2 = (n: number): string => String(n).padStart(2, '0');
const makeDate = (y: number, m: number, d: number, hour = 12): Date => {
    const maxDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return new Date(Date.UTC(y, m - 1, Math.min(d, maxDay), hour));
};
const parseIsoDate = (iso: string): Date => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12));
};
const addMonths = (y: number, m: number, delta: number): [number, number] => {
    const total = y * 12 + (m - 1) + delta;
    return [Math.floor(total / 12), (total % 12) + 1];
};
const getOrThrow = <T>(map: Map<string, T>, key: string, label: string): T => {
    const val = map.get(key);
    if (val === undefined) throw new Error(`${label} não encontrado no mapa: "${key}"`);
    return val;
};

type DemoSplit = {
    personName: string;
    amountCents: number;
    isReimbursable: boolean;
    reimbursementStatus: 'PENDING' | 'RECEIVED';
    receivedAt: Date | null;
};

type DemoTransaction = {
    account: string;
    invoiceKey: string | null;
    category: string;
    subcategory: string;
    merchant: string | null;
    description: string;
    type: 'INCOME' | 'EXPENSE';
    costNature: CostNature | null;
    amountCents: number;
    transactionDate: Date;
    dueDate: Date;
    paidAt: Date | null;
    status: 'PENDING' | 'PAID';
    installmentGroupKey: string | null;
    installmentNumber: number | null;
    totalInstallments: number | null;
    recurringKey: string | null;
    notes: string | null;
    splits: DemoSplit[];
};

type DemoInvoice = {
    key: string;
    account: string;
    referenceYear: number;
    referenceMonth: number;
    closingDate: Date;
    dueDate: Date;
    status: 'OPEN' | 'PAID';
    grossCents: number;
};

type DemoInstallmentPlan = {
    key: string;
    description: string;
    account: 'Cartão Platinum' | 'Cartão Digital';
    category: string;
    subcategory: string;
    merchant: string | null;
    totalInstallments: number;
    installmentAmountCents: number;
    startYear: number;
    startMonth: number;
    purchaseDay: number;
    split?: {
        personName: string;
        amountCents: number;
    };
};

// ==================== MONTAGEM DO CENÁRIO DEMO ====================

function buildDemoDataset() {
    const transactions: DemoTransaction[] = [];
    const invoices = new Map<string, DemoInvoice>();

    const CARD_META: Record<'Cartão Platinum' | 'Cartão Digital', { closingDay: number; dueDay: number; }> = {
        'Cartão Platinum': { closingDay: 10, dueDay: 18 },
        'Cartão Digital': { closingDay: 15, dueDay: 25 },
    };

    const ensureInvoice = (
        account: 'Cartão Platinum' | 'Cartão Digital',
        year: number,
        month: number,
        addAmountCents: number,
    ): DemoInvoice => {
        const key = `${account}::${year}-${pad2(month)}`;
        const existing = invoices.get(key);
        if (existing) {
            existing.grossCents += addAmountCents;
            return existing;
        }

        const meta = CARD_META[account];
        const isPastMonth = year < 2026 || (year === 2026 && month <= 11);
        const inv: DemoInvoice = {
            key,
            account,
            referenceYear: year,
            referenceMonth: month,
            closingDate: makeDate(year, month, meta.closingDay, 0),
            dueDate: makeDate(year, month, meta.dueDay, 0),
            status: isPastMonth ? 'PAID' : 'OPEN',
            grossCents: addAmountCents,
        };
        invoices.set(key, inv);
        return inv;
    };

    // Helper para lançar item no cartão com fatura correta
    const pushCardTx = (params: {
        account: 'Cartão Platinum' | 'Cartão Digital';
        year: number;
        month: number;
        purchaseDay: number;
        category: string;
        subcategory: string;
        merchant: string | null;
        description: string;
        costNature: CostNature;
        amountCents: number;
        recurringKey?: string | null;
        installmentGroupKey?: string | null;
        installmentNumber?: number | null;
        totalInstallments?: number | null;
        notes?: string | null;
        splits?: DemoSplit[];
    }) => {
        const inv = ensureInvoice(params.account, params.year, params.month, params.amountCents);
        const isPaid = inv.status === 'PAID';
        const [txYear, txMonth] =
            params.purchaseDay > CARD_META[params.account].closingDay
                ? addMonths(params.year, params.month, -1)
                : [params.year, params.month];

        transactions.push({
            account: params.account,
            invoiceKey: inv.key,
            category: params.category,
            subcategory: params.subcategory,
            merchant: params.merchant,
            description: params.description,
            type: 'EXPENSE',
            costNature: params.costNature,
            amountCents: params.amountCents,
            transactionDate: makeDate(txYear, txMonth, params.purchaseDay),
            dueDate: inv.dueDate,
            paidAt: isPaid ? makeDate(params.year, params.month, CARD_META[params.account].dueDay, 14) : null,
            status: isPaid ? 'PAID' : 'PENDING',
            installmentGroupKey: params.installmentGroupKey ?? null,
            installmentNumber: params.installmentNumber ?? null,
            totalInstallments: params.totalInstallments ?? null,
            recurringKey: params.recurringKey ?? null,
            notes: params.notes ?? null,
            splits: params.splits ?? [],
        });
    };

    // 1. Parcelamentos ativos (geram histórico + projeção escalonada até Mai/2027)
    const installmentPlans: DemoInstallmentPlan[] = [
        {
            key: 'inst_smartphone',
            description: 'Smartphone 256GB (Compra Compartilhada)',
            account: 'Cartão Platinum',
            category: 'Compras & Lazer',
            subcategory: 'Eletrônicos',
            merchant: 'TechStore',
            totalInstallments: 5,
            installmentAmountCents: 42000,
            startYear: 2026,
            startMonth: 9,
            purchaseDay: 22,
            split: { personName: 'Marina Costa', amountCents: 42000 },
        },
        {
            key: 'inst_notebook',
            description: 'Notebook Ultrafino Trabalho',
            account: 'Cartão Platinum',
            category: 'Compras & Lazer',
            subcategory: 'Eletrônicos',
            merchant: 'TechStore',
            totalInstallments: 6,
            installmentAmountCents: 54990,
            startYear: 2026,
            startMonth: 10,
            purchaseDay: 18,
        },
        {
            key: 'inst_cadeira',
            description: 'Cadeira Ergonômica Home Office',
            account: 'Cartão Platinum',
            category: 'Compras & Lazer',
            subcategory: 'Casa e Decoração',
            merchant: 'Casa & Design',
            totalInstallments: 4,
            installmentAmountCents: 28500,
            startYear: 2026,
            startMonth: 11,
            purchaseDay: 20,
        },
        {
            key: 'inst_viagem',
            description: 'Passagem Aérea Férias',
            account: 'Cartão Platinum',
            category: 'Compras & Lazer',
            subcategory: 'Entretenimento',
            merchant: 'Marketplace Online',
            totalInstallments: 6,
            installmentAmountCents: 31000,
            startYear: 2026,
            startMonth: 12,
            purchaseDay: 24,
            split: { personName: 'Lucas Mendes', amountCents: 15500 },
        },
    ];

    for (const plan of installmentPlans) {
        for (let i = 1; i <= plan.totalInstallments; i++) {
            const [y, m] = addMonths(plan.startYear, plan.startMonth, i - 1);
            const isPast = y < 2026 || (y === 2026 && m <= 11);

            const splits: DemoSplit[] = plan.split
                ? [
                    {
                        personName: plan.split.personName,
                        amountCents: plan.split.amountCents,
                        isReimbursable: true,
                        reimbursementStatus: isPast ? 'RECEIVED' : 'PENDING',
                        receivedAt: isPast ? makeDate(y, m, 18, 15) : null,
                    },
                ]
                : [];

            pushCardTx({
                account: plan.account,
                year: y,
                month: m,
                purchaseDay: plan.purchaseDay,
                category: plan.category,
                subcategory: plan.subcategory,
                merchant: plan.merchant,
                description: plan.description,
                costNature: 'VARIABLE',
                amountCents: plan.installmentAmountCents,
                installmentGroupKey: plan.key,
                installmentNumber: i,
                totalInstallments: plan.totalInstallments,
                notes: plan.split ? `Rateio combinado com ${plan.split.personName}` : null,
                splits,
            });
        }
    }

    // 2. Histórico mensal completo: Setembro a Dezembro/2026 (hoje = 12/12/2026)
    const monthlyConfig = [
        {
            year: 2026,
            month: 9,
            energia: 16840,
            freelance: 0,
            rendimentos: 11250,
            mercado1: 49500,
            mercado2: 36800,
            mercado3: 24200,
            restaurante: 16400,
            delivery1: 8990,
            delivery2: 7450,
            cafe: 4600,
            combustivel1: 21500,
            combustivel2: 19500,
            uber: 7800,
            farmacia: 9240,
            lazer: 13500,
            educacao: 8990,
        },
        {
            year: 2026,
            month: 10,
            energia: 17920,
            freelance: 145000,
            rendimentos: 11890,
            mercado1: 52800,
            mercado2: 38900,
            mercado3: 21500,
            restaurante: 19800,
            delivery1: 11200,
            delivery2: 8600,
            cafe: 5200,
            combustivel1: 22000,
            combustivel2: 20500,
            uber: 9450,
            farmacia: 11800,
            lazer: 24500,
            educacao: 12900,
        },
        {
            year: 2026,
            month: 11,
            energia: 19280,
            freelance: 0,
            rendimentos: 12430,
            mercado1: 54200,
            mercado2: 41200,
            mercado3: 26400,
            restaurante: 21500,
            delivery1: 12800,
            delivery2: 9800,
            cafe: 5800,
            combustivel1: 23000,
            combustivel2: 21000,
            uber: 8200,
            farmacia: 8450,
            lazer: 29900,
            educacao: 7990,
        },
        {
            year: 2026,
            month: 12,
            energia: 19650,
            freelance: 165000,
            rendimentos: 13120,
            mercado1: 51200,
            mercado2: 34800,
            mercado3: 18500,
            restaurante: 36000, // Jantar confraternização com rateio 50% (Carla Souza)
            delivery1: 11800,
            delivery2: 9600,
            cafe: 6400,
            combustivel1: 22500,
            combustivel2: 18500,
            uber: 9200,
            farmacia: 7850,
            lazer: 32500,
            educacao: 11900,
        },
    ];

    for (const cfg of monthlyConfig) {
        const { year: y, month: m } = cfg;
        const isPastMonth = m <= 11;
        const isPaidByDay = (day: number): boolean => isPastMonth || day <= 12;

        // 2.1 Receitas
        transactions.push({
            account: 'Conta Principal',
            invoiceKey: null,
            category: 'Receitas',
            subcategory: 'Salário',
            merchant: null,
            description: 'Salário Mensal',
            type: 'INCOME',
            costNature: 'FIXED',
            amountCents: 780000,
            transactionDate: makeDate(y, m, 5),
            dueDate: makeDate(y, m, 5),
            paidAt: makeDate(y, m, 5, 9),
            status: 'PAID',
            installmentGroupKey: null,
            installmentNumber: null,
            totalInstallments: null,
            recurringKey: 'salario',
            notes: null,
            splits: [],
        });

        if (cfg.freelance > 0) {
            transactions.push({
                account: 'Conta Principal',
                invoiceKey: null,
                category: 'Receitas',
                subcategory: 'Freelance',
                merchant: null,
                description: m === 10 ? 'Consultoria Front-end' : 'Projeto Landing Page',
                type: 'INCOME',
                costNature: 'VARIABLE',
                amountCents: cfg.freelance,
                transactionDate: makeDate(y, m, 11),
                dueDate: makeDate(y, m, 11),
                paidAt: makeDate(y, m, 11, 16),
                status: 'PAID',
                installmentGroupKey: null,
                installmentNumber: null,
                totalInstallments: null,
                recurringKey: null,
                notes: 'Renda extra de projeto sob demanda',
                splits: [],
            });
        }

        transactions.push({
            account: 'Reserva de Emergência',
            invoiceKey: null,
            category: 'Receitas',
            subcategory: 'Rendimentos',
            merchant: null,
            description: 'Rendimento CDB Liquidez Diária',
            type: 'INCOME',
            costNature: 'VARIABLE',
            amountCents: cfg.rendimentos,
            transactionDate: makeDate(y, m, 10),
            dueDate: makeDate(y, m, 10),
            paidAt: makeDate(y, m, 10, 10),
            status: 'PAID',
            installmentGroupKey: null,
            installmentNumber: null,
            totalInstallments: null,
            recurringKey: null,
            notes: null,
            splits: [],
        });

        // 2.2 Contas Fixas na Conta Principal
        const fixedBills: Array<{
            day: number;
            description: string;
            category: string;
            subcategory: string;
            merchant: string | null;
            amountCents: number;
            recurringKey: string;
        }> = [
                { day: 5, description: 'Aluguel Apartamento', category: 'Moradia', subcategory: 'Aluguel', merchant: null, amountCents: 185000, recurringKey: 'aluguel' },
                { day: 10, description: 'Condomínio', category: 'Moradia', subcategory: 'Condomínio', merchant: null, amountCents: 42000, recurringKey: 'condominio' },
                { day: 15, description: 'Energia Elétrica', category: 'Moradia', subcategory: 'Energia', merchant: null, amountCents: cfg.energia, recurringKey: 'energia' },
                { day: 15, description: 'Internet Fibra 500Mb', category: 'Moradia', subcategory: 'Internet', merchant: 'FibraNet', amountCents: 11990, recurringKey: 'internet' },
                { day: 20, description: 'Seguro Auto', category: 'Transporte', subcategory: 'Seguro Auto', merchant: null, amountCents: 18900, recurringKey: 'seguro_auto' },
            ];

        for (const bill of fixedBills) {
            const paid = isPaidByDay(bill.day);
            transactions.push({
                account: 'Conta Principal',
                invoiceKey: null,
                category: bill.category,
                subcategory: bill.subcategory,
                merchant: bill.merchant,
                description: bill.description,
                type: 'EXPENSE',
                costNature: 'FIXED',
                amountCents: bill.amountCents,
                transactionDate: makeDate(y, m, bill.day),
                dueDate: makeDate(y, m, bill.day),
                paidAt: paid ? makeDate(y, m, bill.day, 14) : null,
                status: paid ? 'PAID' : 'PENDING',
                installmentGroupKey: null,
                installmentNumber: null,
                totalInstallments: null,
                recurringKey: bill.recurringKey,
                notes: null,
                splits: [],
            });
        }

        // 2.3 Assinaturas no Cartão Digital
        const subs: Array<{
            day: number;
            description: string;
            category: string;
            subcategory: string;
            merchant: string;
            amountCents: number;
            recurringKey: string;
        }> = [
                { day: 8, description: 'Academia Movimento', category: 'Saúde & Bem-Estar', subcategory: 'Academia', merchant: 'Academia Movimento', amountCents: 14990, recurringKey: 'academia' },
                { day: 10, description: 'StreamFlix 4K', category: 'Assinaturas', subcategory: 'Streaming', merchant: 'StreamFlix', amountCents: 5590, recurringKey: 'streamflix' },
                { day: 12, description: 'MusicPlus Duo', category: 'Assinaturas', subcategory: 'Streaming', merchant: 'MusicPlus', amountCents: 2790, recurringKey: 'musicplus' },
                { day: 14, description: 'CloudAI Pro', category: 'Assinaturas', subcategory: 'Softwares e IA', merchant: 'CloudAI Pro', amountCents: 10500, recurringKey: 'cloudai' },
                { day: 15, description: 'Clube Prime', category: 'Assinaturas', subcategory: 'Clube de Benefícios', merchant: 'Clube Prime', amountCents: 1990, recurringKey: 'clube_prime' },
            ];

        for (const sub of subs) {
            pushCardTx({
                account: 'Cartão Digital',
                year: y,
                month: m,
                purchaseDay: sub.day,
                category: sub.category,
                subcategory: sub.subcategory,
                merchant: sub.merchant,
                description: sub.description,
                costNature: 'SUBSCRIPTION',
                amountCents: sub.amountCents,
                recurringKey: sub.recurringKey,
            });
        }

        // 2.4 Despesas Variáveis (Cartão Platinum, Cartão Digital e Carteira)
        pushCardTx({
            account: 'Cartão Platinum',
            year: y,
            month: m,
            purchaseDay: 2,
            category: 'Alimentação',
            subcategory: 'Supermercado',
            merchant: 'Supermercado Central',
            description: 'Compras do Mês',
            costNature: 'VARIABLE',
            amountCents: cfg.mercado1,
        });
        pushCardTx({
            account: 'Cartão Platinum',
            year: y,
            month: m,
            purchaseDay: 6,
            category: 'Alimentação',
            subcategory: 'Supermercado',
            merchant: 'Empório Fresco',
            description: 'Hortifruti e Açougue',
            costNature: 'VARIABLE',
            amountCents: cfg.mercado2,
        });
        pushCardTx({
            account: 'Cartão Digital',
            year: y,
            month: m,
            purchaseDay: 9,
            category: 'Alimentação',
            subcategory: 'Supermercado',
            merchant: 'Supermercado Central',
            description: 'Reposição Semanal',
            costNature: 'VARIABLE',
            amountCents: cfg.mercado3,
        });

        const isDecDinner = m === 12;
        pushCardTx({
            account: 'Cartão Platinum',
            year: y,
            month: m,
            purchaseDay: 7,
            category: 'Alimentação',
            subcategory: 'Restaurantes',
            merchant: 'Bistrô da Esquina',
            description: isDecDinner ? 'Jantar de Confraternização' : 'Almoço de Domingo',
            costNature: 'VARIABLE',
            amountCents: cfg.restaurante,
            notes: isDecDinner ? 'Conta dividida 50/50 com Carla Souza' : null,
            splits: isDecDinner
                ? [
                    {
                        personName: 'Carla Souza',
                        amountCents: 18000,
                        isReimbursable: true,
                        reimbursementStatus: 'PENDING',
                        receivedAt: null,
                    },
                ]
                : [],
        });

        pushCardTx({
            account: 'Cartão Digital',
            year: y,
            month: m,
            purchaseDay: 4,
            category: 'Alimentação',
            subcategory: 'Delivery',
            merchant: 'Pizzaria Forno',
            description: 'Pizza Sexta-feira',
            costNature: 'VARIABLE',
            amountCents: cfg.delivery1,
        });
        pushCardTx({
            account: 'Cartão Digital',
            year: y,
            month: m,
            purchaseDay: 11,
            category: 'Alimentação',
            subcategory: 'Delivery',
            merchant: 'App Delivery',
            description: 'Hambúrguer Artesanal',
            costNature: 'VARIABLE',
            amountCents: cfg.delivery2,
        });

        // Cafeteria paga na Carteira (dinheiro)
        transactions.push({
            account: 'Carteira',
            invoiceKey: null,
            category: 'Alimentação',
            subcategory: 'Cafeteria',
            merchant: 'Café Grão Nobre',
            description: 'Café Especial e Pão de Queijo',
            type: 'EXPENSE',
            costNature: 'VARIABLE',
            amountCents: cfg.cafe,
            transactionDate: makeDate(y, m, 8),
            dueDate: makeDate(y, m, 8),
            paidAt: makeDate(y, m, 8, 15),
            status: 'PAID',
            installmentGroupKey: null,
            installmentNumber: null,
            totalInstallments: null,
            recurringKey: null,
            notes: null,
            splits: [],
        });

        pushCardTx({
            account: 'Cartão Platinum',
            year: y,
            month: m,
            purchaseDay: 3,
            category: 'Transporte',
            subcategory: 'Combustível',
            merchant: 'Posto Avenida',
            description: 'Abastecimento Gasolina',
            costNature: 'VARIABLE',
            amountCents: cfg.combustivel1,
        });
        pushCardTx({
            account: 'Cartão Platinum',
            year: y,
            month: m,
            purchaseDay: 10,
            category: 'Transporte',
            subcategory: 'Combustível',
            merchant: 'Posto Avenida',
            description: 'Abastecimento Gasolina',
            costNature: 'VARIABLE',
            amountCents: cfg.combustivel2,
        });
        pushCardTx({
            account: 'Cartão Digital',
            year: y,
            month: m,
            purchaseDay: 9,
            category: 'Transporte',
            subcategory: 'Apps de Mobilidade',
            merchant: 'Uber / 99',
            description: 'Corridas Urbanas',
            costNature: 'VARIABLE',
            amountCents: cfg.uber,
        });

        pushCardTx({
            account: 'Cartão Digital',
            year: y,
            month: m,
            purchaseDay: 6,
            category: 'Saúde & Bem-Estar',
            subcategory: 'Farmácia',
            merchant: 'Farmácia Bem-Estar',
            description: 'Medicamentos e Vitaminas',
            costNature: 'VARIABLE',
            amountCents: cfg.farmacia,
        });

        pushCardTx({
            account: 'Cartão Platinum',
            year: y,
            month: m,
            purchaseDay: 8,
            category: 'Compras & Lazer',
            subcategory: m === 12 ? 'Vestuário' : 'Entretenimento',
            merchant: m === 12 ? 'Moda Urbana' : 'CinePark',
            description: m === 12 ? 'Presentes e Vestuário' : 'Cinema e Passeio',
            costNature: 'VARIABLE',
            amountCents: cfg.lazer,
        });

        pushCardTx({
            account: 'Cartão Digital',
            year: y,
            month: m,
            purchaseDay: 5,
            category: 'Educação',
            subcategory: m % 2 === 0 ? 'Cursos' : 'Livros',
            merchant: m % 2 === 0 ? 'Plataforma Dev' : 'Livraria Horizonte',
            description: m % 2 === 0 ? 'Curso Arquitetura de Software' : 'Livro Clean Architecture',
            costNature: 'VARIABLE',
            amountCents: cfg.educacao,
        });
    }

    // 3. Orçamentos (Nov/2026 e Dez/2026 — incluindo sub-teto de Delivery)
    const budgets: Array<{
        referenceYear: number;
        referenceMonth: number;
        category: string;
        subcategory: string | null;
        plannedAmountCents: number;
    }> = [
            // Novembro/2026
            { referenceYear: 2026, referenceMonth: 11, category: 'Alimentação', subcategory: null, plannedAmountCents: 165000 },
            { referenceYear: 2026, referenceMonth: 11, category: 'Alimentação', subcategory: 'Delivery', plannedAmountCents: 25000 },
            { referenceYear: 2026, referenceMonth: 11, category: 'Transporte', subcategory: null, plannedAmountCents: 75000 },
            { referenceYear: 2026, referenceMonth: 11, category: 'Compras & Lazer', subcategory: null, plannedAmountCents: 150000 },
            { referenceYear: 2026, referenceMonth: 11, category: 'Saúde & Bem-Estar', subcategory: null, plannedAmountCents: 30000 },
            { referenceYear: 2026, referenceMonth: 11, category: 'Educação', subcategory: null, plannedAmountCents: 20000 },
            // Dezembro/2026 (ideal para print: mistura de verde, atenção e estourado)
            { referenceYear: 2026, referenceMonth: 12, category: 'Alimentação', subcategory: null, plannedAmountCents: 160000 },
            { referenceYear: 2026, referenceMonth: 12, category: 'Alimentação', subcategory: 'Delivery', plannedAmountCents: 25000 },
            { referenceYear: 2026, referenceMonth: 12, category: 'Transporte', subcategory: null, plannedAmountCents: 75000 },
            { referenceYear: 2026, referenceMonth: 12, category: 'Compras & Lazer', subcategory: null, plannedAmountCents: 120000 },
            { referenceYear: 2026, referenceMonth: 12, category: 'Saúde & Bem-Estar', subcategory: null, plannedAmountCents: 30000 },
            { referenceYear: 2026, referenceMonth: 12, category: 'Educação', subcategory: null, plannedAmountCents: 20000 },
        ];

    return { transactions, invoices, installmentPlans, budgets };
}

// ==================== EXECUÇÃO DO SEED ====================

async function main() {
    const forceReset = process.argv.includes('--force');

    let user = await prisma.user.findUnique({ where: { email: DEMO_USER.email } });
    const passwordHash = await bcrypt.hash(DEMO_USER.password, 10);

    if (!user) {
        user = await prisma.user.create({
            data: {
                name: DEMO_USER.name,
                email: DEMO_USER.email,
                passwordHash,
            },
        });
        console.log(`[Seed Demo] Usuário criado: ${user.email}`);
    } else {
        await prisma.user.update({
            where: { id: user.id },
            data: { name: DEMO_USER.name, passwordHash },
        });
        console.log(`[Seed Demo] Usuário existente encontrado: ${user.email}`);
    }

    const existingTxCount = await prisma.transaction.count({ where: { userId: user.id } });
    if (existingTxCount > 0 && !forceReset) {
        console.log(`[Seed Demo] Já existem ${existingTxCount} transações para ${user.email}.`);
        console.log('[Seed Demo] Para resetar e repopular a conta demo, execute com --force.');
        return;
    }

    if (forceReset) {
        console.log(`[Seed Demo] --force ativo: limpando dados exclusivos de ${user.email}...`);
        await prisma.$transaction([
            prisma.transactionSplit.deleteMany({ where: { transaction: { userId: user.id } } }),
            prisma.transaction.deleteMany({ where: { userId: user.id } }),
            prisma.installmentGroup.deleteMany({ where: { userId: user.id } }),
            prisma.creditCardInvoice.deleteMany({ where: { userId: user.id } }),
            prisma.recurringRule.deleteMany({ where: { userId: user.id } }),
            prisma.budget.deleteMany({ where: { userId: user.id } }),
            prisma.merchant.deleteMany({ where: { userId: user.id } }),
            prisma.subcategory.deleteMany({ where: { userId: user.id } }),
            prisma.category.deleteMany({ where: { userId: user.id } }),
            prisma.account.deleteMany({ where: { userId: user.id } }),
        ]);
    }

    // 1. Contas e Cartões
    const accountMap = new Map<string, string>();
    for (const acc of SEED_ACCOUNTS) {
        let record = await prisma.account.findFirst({
            where: { userId: user.id, name: { equals: acc.name, mode: 'insensitive' } },
        });
        if (!record) {
            const isCard = acc.type === 'CREDIT_CARD';
            record = await prisma.account.create({
                data: {
                    userId: user.id,
                    name: acc.name,
                    type: acc.type,
                    closingDay: isCard ? (acc.closingDay ?? null) : null,
                    dueDay: isCard ? (acc.dueDay ?? null) : null,
                    creditLimitCents: isCard ? (acc.creditLimitCents ?? null) : null,
                    initialBalanceCents: isCard ? 0 : (acc.initialBalanceCents ?? 0),
                },
            });
        }
        accountMap.set(acc.name, record.id);
    }

    // 2. Categorias e Subcategorias
    const categoryMap = new Map<string, string>();
    const subcategoryMap = new Map<string, string>();
    for (const cat of SEED_CATEGORIES) {
        let category = await prisma.category.findFirst({
            where: { userId: user.id, type: cat.type, name: { equals: cat.name, mode: 'insensitive' } },
        });
        if (!category) {
            category = await prisma.category.create({
                data: { userId: user.id, name: cat.name, type: cat.type, color: cat.color, icon: cat.icon },
            });
        }
        categoryMap.set(cat.name, category.id);

        for (const subName of cat.subcategories) {
            let sub = await prisma.subcategory.findFirst({
                where: { categoryId: category.id, name: { equals: subName, mode: 'insensitive' } },
            });
            if (!sub) {
                sub = await prisma.subcategory.create({
                    data: { userId: user.id, categoryId: category.id, name: subName },
                });
            }
            subcategoryMap.set(`${cat.name}::${subName}`, sub.id);
        }
    }

    // 3. Estabelecimentos
    const merchantMap = new Map<string, string>();
    for (const [name, catName, subName] of SEED_MERCHANTS) {
        const defaultSubcategoryId =
            catName && subName ? (subcategoryMap.get(`${catName}::${subName}`) ?? null) : null;
        let record = await prisma.merchant.findFirst({
            where: { userId: user.id, name: { equals: name, mode: 'insensitive' } },
        });
        if (!record) {
            record = await prisma.merchant.create({
                data: { userId: user.id, name, defaultSubcategoryId },
            });
        }
        merchantMap.set(name, record.id);
    }

    // 4. Regras de Recorrência
    const recurringMap = new Map<string, string>();
    for (const rule of SEED_RECURRING_RULES) {
        const created = await prisma.recurringRule.create({
            data: {
                userId: user.id,
                accountId: getOrThrow(accountMap, rule.account, 'Conta'),
                categoryId: getOrThrow(categoryMap, rule.category, 'Categoria'),
                subcategoryId: getOrThrow(subcategoryMap, `${rule.category}::${rule.subcategory}`, 'Subcategoria'),
                merchantId: rule.merchant ? getOrThrow(merchantMap, rule.merchant, 'Estabelecimento') : null,
                description: rule.description,
                type: rule.type,
                costNature: rule.costNature,
                expectedAmountCents: rule.expectedAmountCents,
                isVariableAmount: rule.isVariableAmount,
                dayOfMonth: rule.dayOfMonth,
                startDate: parseIsoDate(rule.startDate),
                endDate: null,
                cancelReminderDate: rule.cancelReminderDate ? parseIsoDate(rule.cancelReminderDate) : null,
                isActive: rule.isActive,
            },
        });
        recurringMap.set(rule.key, created.id);
    }

    const demo = buildDemoDataset();

    // 5. Faturas de Cartão
    const invoiceMap = new Map<string, string>();
    for (const inv of demo.invoices.values()) {
        const created = await prisma.creditCardInvoice.create({
            data: {
                userId: user.id,
                accountId: getOrThrow(accountMap, inv.account, 'Cartão'),
                referenceYear: inv.referenceYear,
                referenceMonth: inv.referenceMonth,
                closingDate: inv.closingDate,
                dueDate: inv.dueDate,
                status: inv.status,
            },
        });
        invoiceMap.set(inv.key, created.id);
    }

    // 6. Grupos de Parcelamento
    const installmentGroupMap = new Map<string, string>();
    for (const plan of demo.installmentPlans) {
        const created = await prisma.installmentGroup.create({
            data: {
                userId: user.id,
                description: plan.description,
                totalAmountCents: plan.installmentAmountCents * plan.totalInstallments,
                totalInstallments: plan.totalInstallments,
                purchaseDate: makeDate(plan.startYear, plan.startMonth, plan.purchaseDay),
            },
        });
        installmentGroupMap.set(plan.key, created.id);
    }

    // 7. Transações e Rateios
    let totalSplits = 0;
    for (const tx of demo.transactions) {
        await prisma.transaction.create({
            data: {
                userId: user.id,
                accountId: getOrThrow(accountMap, tx.account, 'Conta'),
                invoiceId: tx.invoiceKey ? getOrThrow(invoiceMap, tx.invoiceKey, 'Fatura') : null,
                paidInvoiceId: null,
                categoryId: getOrThrow(categoryMap, tx.category, 'Categoria'),
                subcategoryId: getOrThrow(subcategoryMap, `${tx.category}::${tx.subcategory}`, 'Subcategoria'),
                merchantId: tx.merchant ? getOrThrow(merchantMap, tx.merchant, 'Estabelecimento') : null,
                installmentGroupId: tx.installmentGroupKey
                    ? getOrThrow(installmentGroupMap, tx.installmentGroupKey, 'Parcelamento')
                    : null,
                recurringRuleId: tx.recurringKey ? getOrThrow(recurringMap, tx.recurringKey, 'Recorrência') : null,
                description: tx.description,
                type: tx.type,
                costNature: tx.costNature,
                amountCents: tx.amountCents,
                installmentNumber: tx.installmentNumber,
                totalInstallments: tx.totalInstallments,
                transactionDate: tx.transactionDate,
                dueDate: tx.dueDate,
                paidAt: tx.paidAt,
                status: tx.status,
                notes: tx.notes,
                splits: tx.splits.length > 0 ? { create: tx.splits } : undefined,
            },
        });
        totalSplits += tx.splits.length;
    }

    // 8. Pagamento das Faturas Quitadas (INVOICE_PAYMENT)
    const mainCheckingId = getOrThrow(accountMap, 'Conta Principal', 'Conta Principal');
    let paidInvoicesCount = 0;
    for (const inv of demo.invoices.values()) {
        if (inv.status !== 'PAID' || inv.grossCents <= 0) continue;

        await prisma.transaction.create({
            data: {
                userId: user.id,
                accountId: mainCheckingId,
                invoiceId: null,
                paidInvoiceId: getOrThrow(invoiceMap, inv.key, 'Fatura'),
                categoryId: null,
                subcategoryId: null,
                merchantId: null,
                description: `Pagamento Fatura ${inv.account} (${pad2(inv.referenceMonth)}/${inv.referenceYear})`,
                type: 'INVOICE_PAYMENT',
                costNature: null,
                amountCents: inv.grossCents,
                transactionDate: inv.dueDate,
                dueDate: inv.dueDate,
                paidAt: makeDate(inv.referenceYear, inv.referenceMonth, inv.dueDate.getUTCDate(), 14),
                status: 'PAID',
                notes: 'Quitação mensal da fatura',
            },
        });
        paidInvoicesCount++;
    }

    // 9. Orçamentos
    for (const b of demo.budgets) {
        await prisma.budget.create({
            data: {
                userId: user.id,
                categoryId: getOrThrow(categoryMap, b.category, 'Categoria'),
                subcategoryId: b.subcategory
                    ? getOrThrow(subcategoryMap, `${b.category}::${b.subcategory}`, 'Subcategoria')
                    : null,
                referenceYear: b.referenceYear,
                referenceMonth: b.referenceMonth,
                plannedAmountCents: b.plannedAmountCents,
            },
        });
    }

    console.log('[Seed Demo] Carga de demonstração concluída com sucesso!');
    console.log(`  - Login Demo:          ${DEMO_USER.email} / ${DEMO_USER.password}`);
    console.log(`  - Contas/Cartões:      ${accountMap.size}`);
    console.log(`  - Categorias:          ${categoryMap.size} (${subcategoryMap.size} subcategorias)`);
    console.log(`  - Estabelecimentos:    ${merchantMap.size}`);
    console.log(`  - Regras Recorrentes:  ${recurringMap.size}`);
    console.log(`  - Faturas:             ${invoiceMap.size} (${paidInvoicesCount} quitadas)`);
    console.log(`  - Parcelamentos:       ${installmentGroupMap.size}`);
    console.log(`  - Transações:          ${demo.transactions.length + paidInvoicesCount}`);
    console.log(`  - Rateios (Splits):    ${totalSplits}`);
    console.log(`  - Orçamentos:          ${demo.budgets.length}`);
}

main()
    .catch((error) => {
        console.error('[Seed Demo] Erro ao executar seed:', error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });