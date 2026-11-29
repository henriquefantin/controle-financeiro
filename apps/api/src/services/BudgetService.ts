import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../errors/AppError.js';
import type {
    CopyBudgetsMonthBody,
    ListBudgetsQuery,
    UpsertBudgetBody,
} from '../middlewares/budgetValidation.js';

const budgetSelect = {
    id: true,
    referenceYear: true,
    referenceMonth: true,
    categoryId: true,
    subcategoryId: true,
    plannedAmountCents: true,
    createdAt: true,
    updatedAt: true,
    category: {
        select: {
            id: true,
            name: true,
            color: true,
            icon: true,
        },
    },
    subcategory: {
        select: {
            id: true,
            name: true,
        },
    },
} as const;

type BudgetWithRelations = Prisma.BudgetGetPayload<{
    select: typeof budgetSelect;
}>;

type SpentBucket = {
    grossSpentCents: number;
    reimbursableCents: number;
    actualAmountCents: number;
    transactionsCount: number;
};

type SubcategoryBreakdownBucket = SpentBucket & {
    subcategoryId: string | null;
    subcategoryName: string;
};

function createEmptyBucket(): SpentBucket {
    return {
        grossSpentCents: 0,
        reimbursableCents: 0,
        actualAmountCents: 0,
        transactionsCount: 0,
    };
}

export function roundPercent(actualCents: number, plannedCents: number): number {
    if (plannedCents <= 0) {
        return 0;
    }
    return Math.round((actualCents / plannedCents) * 10000) / 100;
}

export function resolveBudgetStatus(
    usagePercent: number,
): 'ON_TRACK' | 'WARNING' | 'EXCEEDED' {
    if (usagePercent > 100) {
        return 'EXCEEDED';
    }
    if (usagePercent >= 80) {
        return 'WARNING';
    }
    return 'ON_TRACK';
}

async function aggregateMonthExpenses(
    userId: string,
    year: number,
    month: number,
    categoryIdFilter?: string,
) {
    const monthStart = new Date(Date.UTC(year, month - 1, 1));
    const nextMonthStart = new Date(Date.UTC(year, month, 1));

    const transactions = await prisma.transaction.findMany({
        where: {
            userId,
            type: 'EXPENSE',
            status: { not: 'CANCELLED' },
            categoryId: categoryIdFilter ? categoryIdFilter : { not: null },
            dueDate: {
                gte: monthStart,
                lt: nextMonthStart,
            },
        },
        select: {
            amountCents: true,
            categoryId: true,
            subcategoryId: true,
            subcategory: {
                select: {
                    id: true,
                    name: true,
                },
            },
            splits: {
                where: { isReimbursable: true },
                select: { amountCents: true },
            },
        },
    });

    const byCategory = new Map<string, SpentBucket>();
    const byCategoryAndSubcategory = new Map<string, SpentBucket>();
    const breakdownByCategory = new Map<
        string,
        Map<string, SubcategoryBreakdownBucket>
    >();

    for (const tx of transactions) {
        if (!tx.categoryId) {
            continue;
        }

        const rawReimbursable = tx.splits.reduce(
            (acc, split) => acc + split.amountCents,
            0,
        );
        const reimbursableCents = Math.min(tx.amountCents, rawReimbursable);
        const netCents = Math.max(0, tx.amountCents - reimbursableCents);

        // Acumula na categoria inteira
        const catBucket = byCategory.get(tx.categoryId) ?? createEmptyBucket();
        catBucket.grossSpentCents += tx.amountCents;
        catBucket.reimbursableCents += reimbursableCents;
        catBucket.actualAmountCents += netCents;
        catBucket.transactionsCount += 1;
        byCategory.set(tx.categoryId, catBucket);

        // Acumula na subcategoria específica
        const subKey = `${tx.categoryId}::${tx.subcategoryId ?? 'NONE'}`;
        const subBucket =
            byCategoryAndSubcategory.get(subKey) ?? createEmptyBucket();
        subBucket.grossSpentCents += tx.amountCents;
        subBucket.reimbursableCents += reimbursableCents;
        subBucket.actualAmountCents += netCents;
        subBucket.transactionsCount += 1;
        byCategoryAndSubcategory.set(subKey, subBucket);

        // Monta breakdown interno da categoria (ex.: Mercado, Marmita, Lanche)
        let categorySubMap = breakdownByCategory.get(tx.categoryId);
        if (!categorySubMap) {
            categorySubMap = new Map();
            breakdownByCategory.set(tx.categoryId, categorySubMap);
        }

        const breakdownKey = tx.subcategoryId ?? 'NONE';
        const breakdownItem = categorySubMap.get(breakdownKey) ?? {
            subcategoryId: tx.subcategoryId,
            subcategoryName: tx.subcategory?.name ?? 'Sem subcategoria',
            ...createEmptyBucket(),
        };

        breakdownItem.grossSpentCents += tx.amountCents;
        breakdownItem.reimbursableCents += reimbursableCents;
        breakdownItem.actualAmountCents += netCents;
        breakdownItem.transactionsCount += 1;
        categorySubMap.set(breakdownKey, breakdownItem);
    }

    return {
        byCategory,
        byCategoryAndSubcategory,
        breakdownByCategory,
    };
}

function buildBudgetResponse(
    budget: BudgetWithRelations,
    aggregates: Awaited<ReturnType<typeof aggregateMonthExpenses>>,
) {
    const isWholeCategory = budget.subcategoryId === null;

    const bucket = isWholeCategory
        ? (aggregates.byCategory.get(budget.categoryId) ?? createEmptyBucket())
        : (aggregates.byCategoryAndSubcategory.get(
            `${budget.categoryId}::${budget.subcategoryId}`,
        ) ?? createEmptyBucket());

    const remainingAmountCents =
        budget.plannedAmountCents - bucket.actualAmountCents;
    const exceededAmountCents = Math.max(
        0,
        bucket.actualAmountCents - budget.plannedAmountCents,
    );
    const usagePercent = roundPercent(
        bucket.actualAmountCents,
        budget.plannedAmountCents,
    );

    const subcategoryBreakdown = isWholeCategory
        ? [
            ...(
                aggregates.breakdownByCategory.get(budget.categoryId)?.values() ?? []
            ),
        ].sort((a, b) => b.actualAmountCents - a.actualAmountCents)
        : [];

    return {
        id: budget.id,
        referenceYear: budget.referenceYear,
        referenceMonth: budget.referenceMonth,
        categoryId: budget.categoryId,
        subcategoryId: budget.subcategoryId,
        plannedAmountCents: budget.plannedAmountCents,
        grossSpentCents: bucket.grossSpentCents,
        reimbursableCents: bucket.reimbursableCents,
        actualAmountCents: bucket.actualAmountCents,
        remainingAmountCents,
        exceededAmountCents,
        usagePercent,
        status: resolveBudgetStatus(usagePercent),
        transactionsCount: bucket.transactionsCount,
        category: budget.category,
        subcategory: budget.subcategory,
        subcategoryBreakdown,
        createdAt: budget.createdAt.toISOString(),
        updatedAt: budget.updatedAt.toISOString(),
    };
}

// ==================== OPERAÇÕES DE ORÇAMENTOS ====================

export async function listBudgetsService(
    userId: string,
    query: ListBudgetsQuery,
) {
    const now = new Date();
    const referenceYear = query.year ?? now.getUTCFullYear();
    const referenceMonth = query.month ?? now.getUTCMonth() + 1;
    const { categoryId } = query;

    const [budgets, aggregates] = await Promise.all([
        prisma.budget.findMany({
            where: {
                userId,
                referenceYear,
                referenceMonth,
                ...(categoryId && { categoryId }),
            },
            select: budgetSelect,
            orderBy: [
                { category: { name: 'asc' } },
                { subcategoryId: 'asc' },
            ],
        }),
        aggregateMonthExpenses(userId, referenceYear, referenceMonth, categoryId),
    ]);

    const items = budgets.map((budget) => buildBudgetResponse(budget, aggregates));

    // Evita dupla contagem no resumo quando há teto para a categoria inteira E subcategoria filha
    const wholeCategoryIds = new Set(
        items
            .filter((item) => item.subcategoryId === null)
            .map((item) => item.categoryId),
    );

    let totalPlannedCents = 0;
    let totalGrossSpentCents = 0;
    let totalReimbursableCents = 0;
    let totalActualCents = 0;
    let onTrackCount = 0;
    let warningCount = 0;
    let exceededCount = 0;

    for (const item of items) {
        if (item.status === 'ON_TRACK') onTrackCount += 1;
        else if (item.status === 'WARNING') warningCount += 1;
        else exceededCount += 1;

        const isNestedInsideWholeCategory =
            item.subcategoryId !== null && wholeCategoryIds.has(item.categoryId);

        if (!isNestedInsideWholeCategory) {
            totalPlannedCents += item.plannedAmountCents;
            totalGrossSpentCents += item.grossSpentCents;
            totalReimbursableCents += item.reimbursableCents;
            totalActualCents += item.actualAmountCents;
        }
    }

    return {
        referenceYear,
        referenceMonth,
        budgets: items,
        summary: {
            budgetsCount: items.length,
            totalPlannedCents,
            totalGrossSpentCents,
            totalReimbursableCents,
            totalActualCents,
            totalRemainingCents: totalPlannedCents - totalActualCents,
            overallUsagePercent: roundPercent(totalActualCents, totalPlannedCents),
            onTrackCount,
            warningCount,
            exceededCount,
        },
    };
}

export async function upsertBudgetService(
    userId: string,
    body: UpsertBudgetBody,
) {
    const {
        referenceYear,
        referenceMonth,
        categoryId,
        subcategoryId,
        plannedAmountCents,
    } = body;

    const normalizedSubcategoryId = subcategoryId ?? null;

    const category = await prisma.category.findFirst({
        where: { id: categoryId, userId },
        select: { id: true, type: true, isArchived: true },
    });

    if (!category) {
        throw new AppError('Categoria não encontrada.', 404);
    }

    if (category.type !== 'EXPENSE') {
        throw new AppError(
            'Orçamentos podem ser configurados apenas para categorias do tipo EXPENSE.',
            400,
        );
    }

    if (category.isArchived) {
        throw new AppError(
            'Não é possível definir orçamento para uma categoria arquivada.',
            400,
        );
    }

    if (normalizedSubcategoryId !== null) {
        const subcategory = await prisma.subcategory.findFirst({
            where: { id: normalizedSubcategoryId, userId },
            select: { id: true, categoryId: true, isArchived: true },
        });

        if (!subcategory) {
            throw new AppError('Subcategoria não encontrada.', 404);
        }

        if (subcategory.isArchived) {
            throw new AppError(
                'Não é possível definir orçamento para uma subcategoria arquivada.',
                400,
            );
        }

        if (subcategory.categoryId !== categoryId) {
            throw new AppError(
                'A subcategoria informada não pertence à categoria selecionada.',
                400,
            );
        }
    }

    const { created, record } = await prisma.$transaction(async (tx) => {
        const existing = await tx.budget.findFirst({
            where: {
                userId,
                referenceYear,
                referenceMonth,
                categoryId,
                subcategoryId: normalizedSubcategoryId,
            },
            select: { id: true },
        });

        if (existing) {
            const updated = await tx.budget.update({
                where: { id: existing.id },
                data: { plannedAmountCents },
                select: budgetSelect,
            });

            return { created: false, record: updated };
        }

        const inserted = await tx.budget.create({
            data: {
                userId,
                referenceYear,
                referenceMonth,
                categoryId,
                subcategoryId: normalizedSubcategoryId,
                plannedAmountCents,
            },
            select: budgetSelect,
        });

        return { created: true, record: inserted };
    });

    const aggregates = await aggregateMonthExpenses(
        userId,
        referenceYear,
        referenceMonth,
        categoryId,
    );

    return {
        created,
        budget: buildBudgetResponse(record, aggregates),
    };
}

export async function copyBudgetsMonthService(
    userId: string,
    body: CopyBudgetsMonthBody,
) {
    const { sourceYear, sourceMonth, targetYear, targetMonth, overwrite } = body;

    const sourceBudgets = await prisma.budget.findMany({
        where: {
            userId,
            referenceYear: sourceYear,
            referenceMonth: sourceMonth,
        },
        include: {
            category: { select: { isArchived: true } },
            subcategory: { select: { isArchived: true } },
        },
    });

    if (sourceBudgets.length === 0) {
        throw new AppError(
            `Nenhum orçamento encontrado em ${String(sourceMonth).padStart(2, '0')}/${sourceYear} para copiar.`,
            404,
        );
    }

    const result = await prisma.$transaction(async (tx) => {
        const existingTargets = await tx.budget.findMany({
            where: {
                userId,
                referenceYear: targetYear,
                referenceMonth: targetMonth,
            },
            select: {
                id: true,
                categoryId: true,
                subcategoryId: true,
            },
        });

        const targetMap = new Map<string, string>();
        for (const target of existingTargets) {
            targetMap.set(
                `${target.categoryId}::${target.subcategoryId ?? 'NONE'}`,
                target.id,
            );
        }

        let createdCount = 0;
        let updatedCount = 0;
        let skippedCount = 0;

        for (const item of sourceBudgets) {
            if (item.category.isArchived || item.subcategory?.isArchived) {
                skippedCount += 1;
                continue;
            }

            const key = `${item.categoryId}::${item.subcategoryId ?? 'NONE'}`;
            const existingTargetId = targetMap.get(key);

            if (existingTargetId) {
                if (overwrite) {
                    await tx.budget.update({
                        where: { id: existingTargetId },
                        data: { plannedAmountCents: item.plannedAmountCents },
                    });
                    updatedCount += 1;
                } else {
                    skippedCount += 1;
                }
                continue;
            }

            await tx.budget.create({
                data: {
                    userId,
                    referenceYear: targetYear,
                    referenceMonth: targetMonth,
                    categoryId: item.categoryId,
                    subcategoryId: item.subcategoryId,
                    plannedAmountCents: item.plannedAmountCents,
                },
            });
            createdCount += 1;
        }

        return { createdCount, updatedCount, skippedCount };
    });

    return {
        source: `${sourceYear}-${String(sourceMonth).padStart(2, '0')}`,
        target: `${targetYear}-${String(targetMonth).padStart(2, '0')}`,
        ...result,
    };
}

export async function deleteBudgetService(userId: string, budgetId: string) {
    const existing = await prisma.budget.findFirst({
        where: { id: budgetId, userId },
        select: { id: true },
    });

    if (!existing) {
        throw new AppError('Orçamento não encontrado.', 404);
    }

    await prisma.budget.delete({
        where: { id: budgetId },
    });
}