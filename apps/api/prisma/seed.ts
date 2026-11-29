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

// ==================== DADOS BASE DA PLANILHA ====================

type SeedAccount = {
    name: string;
    type: 'CHECKING' | 'CASH' | 'CREDIT_CARD' | 'SAVINGS';
    closingDay?: number;
    dueDay?: number;
    creditLimitCents?: number;
    initialBalanceCents?: number;
};

type SeedCategory = {
    name: string;
    type: 'INCOME' | 'EXPENSE';
    color: string;
    icon: string;
    subcategories: string[];
};

type SeedMerchant = {
    name: string;
    defaultSubcategory?: {
        categoryName: string;
        subcategoryName: string;
    };
};

const SEED_ACCOUNTS: SeedAccount[] = [
    {
        name: 'Conta Caixa',
        type: 'CHECKING',
        initialBalanceCents: 0,
    },
    {
        name: 'Dinheiro',
        type: 'CASH',
        initialBalanceCents: 0,
    },
    {
        name: 'Cartão MercadoPago',
        type: 'CREDIT_CARD',
        closingDay: 25,
        dueDay: 5,
        creditLimitCents: 600000, // R$ 6.000,00 (ajuste depois via PUT /accounts/:id)
    },
    {
        name: 'Cartão Assinaturas',
        type: 'CREDIT_CARD',
        closingDay: 20,
        dueDay: 1,
        creditLimitCents: 200000, // R$ 2.000,00
    },
];

const SEED_CATEGORIES: SeedCategory[] = [
    {
        name: 'Receitas',
        type: 'INCOME',
        color: '#10b981',
        icon: 'wallet',
        subcategories: ['Salário', 'Renda Extra', 'Reembolso Avulso'],
    },
    {
        name: 'Moradia',
        type: 'EXPENSE',
        color: '#3b82f6',
        icon: 'home',
        subcategories: [
            'Financiamento',
            'Condomínio',
            'Luz',
            'Gás',
            'Internet',
            'Seguro Casa',
            'IPTU',
            'Manutenção',
        ],
    },
    {
        name: 'Alimentação',
        type: 'EXPENSE',
        color: '#f97316',
        icon: 'utensils',
        subcategories: ['Mercado', 'Marmita', 'Lanche', 'Padaria e Água'],
    },
    {
        name: 'Veículo',
        type: 'EXPENSE',
        color: '#ef4444',
        icon: 'car',
        subcategories: [
            'Combustível',
            'Seguro',
            'Manutenção',
            'IPVA e Licenciamento',
            'Estacionamento e App',
        ],
    },
    {
        name: 'Assinaturas',
        type: 'EXPENSE',
        color: '#8b5cf6',
        icon: 'repeat',
        subcategories: ['Streaming', 'Softwares e IA', 'Benefícios', 'Telefonia'],
    },
    {
        name: 'Saúde & Bem-Estar',
        type: 'EXPENSE',
        color: '#ec4899',
        icon: 'heart-pulse',
        subcategories: [
            'Farmácia',
            'Dentista e Consultas',
            'Academia',
            'Cabelo e Barbearia',
            'Seguro de Vida',
        ],
    },
    {
        name: 'Compras & Casa',
        type: 'EXPENSE',
        color: '#eab308',
        icon: 'shopping-bag',
        subcategories: [
            'Eletrônicos',
            'Móveis e Decoração',
            'Vestuário',
            'Utilidades Domésticas',
            'Presentes',
        ],
    },
    {
        name: 'Educação',
        type: 'EXPENSE',
        color: '#06b6d4',
        icon: 'graduation-cap',
        subcategories: ['Cursos', 'Livros e Materiais'],
    },
    {
        name: 'Financeiro',
        type: 'EXPENSE',
        color: '#64748b',
        icon: 'landmark',
        subcategories: ['Tarifas Bancárias', 'Anuidade Cartão', 'Previdência'],
    },
];

const SEED_MERCHANTS: SeedMerchant[] = [
    // Alimentação > Mercado
    { name: 'Zat', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Mercado' } },
    { name: 'Viza', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Mercado' } },
    { name: 'Nordio', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Mercado' } },
    { name: 'Toni', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Mercado' } },
    { name: 'Santelmo', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Mercado' } },
    { name: 'Caita', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Mercado' } },
    { name: 'Econômico', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Mercado' } },
    { name: 'Tama', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Mercado' } },

    // Alimentação > Marmita
    { name: 'Bom Paladar', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Marmita' } },
    { name: 'Checkin', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Marmita' } },

    // Alimentação > Lanche
    { name: 'Fredies', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Mafia', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Pertutti', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Pastel e Cia', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Espetinho', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Monge', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Galgo', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Parada Obrigatória', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Gratto', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Guarani', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Grilos', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Casillero', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Fermentaria', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Davinos', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Sinhá Rosa', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Cavalet', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Finna', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Três Colinas', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'I Love Pastel', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },
    { name: 'Cacau Show', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Lanche' } },

    // Alimentação > Padaria e Água
    { name: 'Padaria', defaultSubcategory: { categoryName: 'Alimentação', subcategoryName: 'Padaria e Água' } },

    // Moradia
    { name: 'Caixa', defaultSubcategory: { categoryName: 'Moradia', subcategoryName: 'Financiamento' } },
    { name: 'Ggnet', defaultSubcategory: { categoryName: 'Moradia', subcategoryName: 'Internet' } },
    { name: 'Unifique', defaultSubcategory: { categoryName: 'Moradia', subcategoryName: 'Internet' } },
    { name: 'Casa dos Parafusos', defaultSubcategory: { categoryName: 'Moradia', subcategoryName: 'Manutenção' } },

    // Veículo
    { name: 'Tomicar', defaultSubcategory: { categoryName: 'Veículo', subcategoryName: 'Manutenção' } },
    { name: 'Uber', defaultSubcategory: { categoryName: 'Veículo', subcategoryName: 'Estacionamento e App' } },

    // Assinaturas
    { name: 'Spotify', defaultSubcategory: { categoryName: 'Assinaturas', subcategoryName: 'Streaming' } },
    { name: 'HBO', defaultSubcategory: { categoryName: 'Assinaturas', subcategoryName: 'Streaming' } },
    { name: 'Globo Play', defaultSubcategory: { categoryName: 'Assinaturas', subcategoryName: 'Streaming' } },
    { name: 'Paramount+', defaultSubcategory: { categoryName: 'Assinaturas', subcategoryName: 'Streaming' } },
    { name: 'OpenAI', defaultSubcategory: { categoryName: 'Assinaturas', subcategoryName: 'Softwares e IA' } },
    { name: 'Google', defaultSubcategory: { categoryName: 'Assinaturas', subcategoryName: 'Softwares e IA' } },
    { name: 'Meli+', defaultSubcategory: { categoryName: 'Assinaturas', subcategoryName: 'Benefícios' } },

    // Saúde & Bem-Estar
    { name: 'Panvel', defaultSubcategory: { categoryName: 'Saúde & Bem-Estar', subcategoryName: 'Farmácia' } },
    { name: 'Droga Raia', defaultSubcategory: { categoryName: 'Saúde & Bem-Estar', subcategoryName: 'Farmácia' } },
    { name: 'Prudential', defaultSubcategory: { categoryName: 'Saúde & Bem-Estar', subcategoryName: 'Seguro de Vida' } },
    { name: 'Manual', defaultSubcategory: { categoryName: 'Saúde & Bem-Estar', subcategoryName: 'Cabelo e Barbearia' } },

    // Compras & Casa
    { name: 'Thiago Modas', defaultSubcategory: { categoryName: 'Compras & Casa', subcategoryName: 'Vestuário' } },
    { name: 'Chilli Beans', defaultSubcategory: { categoryName: 'Compras & Casa', subcategoryName: 'Vestuário' } },
    { name: 'Magia da Lua', defaultSubcategory: { categoryName: 'Compras & Casa', subcategoryName: 'Vestuário' } },
    { name: 'Lojão Astral', defaultSubcategory: { categoryName: 'Compras & Casa', subcategoryName: 'Utilidades Domésticas' } },
    { name: 'Milium', defaultSubcategory: { categoryName: 'Compras & Casa', subcategoryName: 'Utilidades Domésticas' } },

    // Educação
    { name: 'Udemy', defaultSubcategory: { categoryName: 'Educação', subcategoryName: 'Cursos' } },

    // Genérico (sem subcategoria padrão fixa)
    { name: 'Mercado Livre' },
];

// ==================== EXECUÇÃO DO SEED ====================

async function main() {
    const targetEmail = (
        process.env.SEED_USER_EMAIL ?? 'henrique@demo.com'
    )
        .trim()
        .toLowerCase();

    let user = await prisma.user.findUnique({
        where: { email: targetEmail },
    });

    if (!user) {
        const defaultPassword = process.env.SEED_USER_PASSWORD ?? '123456';
        const passwordHash = await bcrypt.hash(defaultPassword, 10);

        user = await prisma.user.create({
            data: {
                name: 'Henrique (Demo)',
                email: targetEmail,
                passwordHash,
            },
        });

        console.log(
            `[Seed] Usuário criado: ${user.email} (senha: ${defaultPassword})`,
        );
    } else {
        console.log(`[Seed] Usuário existente encontrado: ${user.email}`);
    }

    // 1. Contas e Cartões
    let createdAccounts = 0;

    for (const acc of SEED_ACCOUNTS) {
        const existing = await prisma.account.findFirst({
            where: {
                userId: user.id,
                name: { equals: acc.name, mode: 'insensitive' },
            },
        });

        if (!existing) {
            const isCreditCard = acc.type === 'CREDIT_CARD';

            await prisma.account.create({
                data: {
                    userId: user.id,
                    name: acc.name,
                    type: acc.type,
                    closingDay: isCreditCard ? (acc.closingDay ?? null) : null,
                    dueDay: isCreditCard ? (acc.dueDay ?? null) : null,
                    creditLimitCents: isCreditCard ? (acc.creditLimitCents ?? null) : null,
                    initialBalanceCents: isCreditCard ? 0 : (acc.initialBalanceCents ?? 0),
                },
            });

            createdAccounts++;
        }
    }

    // 2. Categorias e Subcategorias (guarda o mapa para vincular aos Merchants)
    const subcategoryMap = new Map<string, string>();
    let createdCategories = 0;
    let createdSubcategories = 0;

    for (const cat of SEED_CATEGORIES) {
        let category = await prisma.category.findFirst({
            where: {
                userId: user.id,
                type: cat.type,
                name: { equals: cat.name, mode: 'insensitive' },
            },
        });

        if (!category) {
            category = await prisma.category.create({
                data: {
                    userId: user.id,
                    name: cat.name,
                    type: cat.type,
                    color: cat.color,
                    icon: cat.icon,
                },
            });

            createdCategories++;
        }

        for (const subName of cat.subcategories) {
            let subcategory = await prisma.subcategory.findFirst({
                where: {
                    categoryId: category.id,
                    name: { equals: subName, mode: 'insensitive' },
                },
            });

            if (!subcategory) {
                subcategory = await prisma.subcategory.create({
                    data: {
                        userId: user.id,
                        categoryId: category.id,
                        name: subName,
                    },
                });

                createdSubcategories++;
            }

            const mapKey = `${cat.name.toLowerCase()}::${subName.toLowerCase()}`;
            subcategoryMap.set(mapKey, subcategory.id);
        }
    }

    // 3. Estabelecimentos (com vínculo de defaultSubcategoryId)
    let createdMerchants = 0;

    for (const item of SEED_MERCHANTS) {
        const defaultSubcategoryId = item.defaultSubcategory
            ? (subcategoryMap.get(
                `${item.defaultSubcategory.categoryName.toLowerCase()}::${item.defaultSubcategory.subcategoryName.toLowerCase()}`,
            ) ?? null)
            : null;

        const existing = await prisma.merchant.findFirst({
            where: {
                userId: user.id,
                name: { equals: item.name, mode: 'insensitive' },
            },
        });

        if (!existing) {
            await prisma.merchant.create({
                data: {
                    userId: user.id,
                    name: item.name,
                    defaultSubcategoryId,
                },
            });

            createdMerchants++;
        } else if (!existing.defaultSubcategoryId && defaultSubcategoryId) {
            await prisma.merchant.update({
                where: { id: existing.id },
                data: { defaultSubcategoryId },
            });
        }
    }

    console.log(
        `[Seed] Concluído! Novos registros -> Contas: ${createdAccounts}, Categorias: ${createdCategories}, Subcategorias: ${createdSubcategories}, Estabelecimentos: ${createdMerchants}`,
    );
}

main()
    .catch((error) => {
        console.error('[Seed] Erro ao executar seed:', error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });