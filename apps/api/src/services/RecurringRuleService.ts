import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../errors/AppError.js';
import type {
    CreateRecurringRuleBody,
    GenerateRecurringBody,
    ListRecurringAlertsQuery,
    ListRecurringRulesQuery,
    UpdateRecurringRuleBody,
    UpdateRecurringRuleStatusBody,
} from '../middlewares/recurringRuleValidation.js';
import {
    buildClampedUtcDate,
    formatDateOnly,
    parseDateOnly,
    resolveInvoicesForInstallments,
} from './InvoiceService.js';

const recurringRuleSelect = {
    id: true,
    accountId: true,
    categoryId: true,
    subcategoryId: true,
    merchantId: true,
    description: true,
    type: true,
    costNature: true,
    expectedAmountCents: true,
    isVariableAmount: true,
    dayOfMonth: true,
    startDate: true,
    endDate: true,
    cancelReminderDate: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
    account: {
        select: {
            id: true,
            name: true,
            type: true,
            isArchived: true,
        },
    },
    category: {
        select: {
            id: true,
            name: true,
            type: true,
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
    merchant: {
        select: {
            id: true,
            name: true,
        },
    },
} as const;

type RecurringRuleWithRelations = Prisma.RecurringRuleGetPayload<{
    select: typeof recurringRuleSelect;
}>;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatRecurringRule(rule: RecurringRuleWithRelations) {
    return {
        ...rule,
        startDate: formatDateOnly(rule.startDate),
        endDate: rule.endDate ? formatDateOnly(rule.endDate) : null,
        cancelReminderDate: rule.cancelReminderDate
            ? formatDateOnly(rule.cancelReminderDate)
            : null,
        createdAt: rule.createdAt.toISOString(),
        updatedAt: rule.updatedAt.toISOString(),
    };
}

// ==================== VALIDAÇÕES DE INTEGRIDADE ====================

async function validateAccount(
    userId: string,
    accountId: string,
    ruleType: 'INCOME' | 'EXPENSE',
) {
    const account = await prisma.account.findFirst({
        where: { id: accountId, userId },
        select: { id: true, type: true, isArchived: true },
    });

    if (!account) {
        throw new AppError('Conta não encontrada.', 404);
    }

    if (account.isArchived) {
        throw new AppError(
            'Não é possível vincular uma conta arquivada à regra de recorrência.',
            400,
        );
    }

    if (ruleType === 'INCOME' && account.type === 'CREDIT_CARD') {
        throw new AppError(
            'Receitas recorrentes não podem ser vinculadas a uma conta do tipo cartão de crédito.',
            400,
        );
    }
}

async function validateCategory(
    userId: string,
    categoryId: string,
    ruleType: 'INCOME' | 'EXPENSE',
) {
    const category = await prisma.category.findFirst({
        where: { id: categoryId, userId },
        select: { id: true, type: true, isArchived: true },
    });

    if (!category) {
        throw new AppError('Categoria não encontrada.', 404);
    }

    if (category.isArchived) {
        throw new AppError(
            'Não é possível vincular uma categoria arquivada à regra de recorrência.',
            400,
        );
    }

    if (category.type !== ruleType) {
        throw new AppError(
            `A categoria selecionada é do tipo ${category.type} e não corresponde à recorrência do tipo ${ruleType}.`,
            400,
        );
    }
}

async function validateSubcategory(
    userId: string,
    subcategoryId: string,
    expectedCategoryId: string,
) {
    const subcategory = await prisma.subcategory.findFirst({
        where: { id: subcategoryId, userId },
        select: { id: true, categoryId: true, isArchived: true },
    });

    if (!subcategory) {
        throw new AppError('Subcategoria não encontrada.', 404);
    }

    if (subcategory.isArchived) {
        throw new AppError(
            'Não é possível vincular uma subcategoria arquivada à regra de recorrência.',
            400,
        );
    }

    if (subcategory.categoryId !== expectedCategoryId) {
        throw new AppError(
            'A subcategoria informada não pertence à categoria selecionada.',
            400,
        );
    }
}

async function validateMerchant(userId: string, merchantId: string) {
    const merchant = await prisma.merchant.findFirst({
        where: { id: merchantId, userId },
        select: { id: true, isArchived: true },
    });

    if (!merchant) {
        throw new AppError('Estabelecimento não encontrado.', 404);
    }

    if (merchant.isArchived) {
        throw new AppError(
            'Não é possível vincular um estabelecimento arquivado à regra de recorrência.',
            400,
        );
    }
}

// ==================== OPERAÇÕES DE RECORRÊNCIAS ====================

export async function listRecurringRulesService(
    userId: string,
    query: ListRecurringRulesQuery,
) {
    const {
        isActive,
        type,
        costNature,
        accountId,
        categoryId,
        isVariableAmount,
        search,
    } = query;

    const rules = await prisma.recurringRule.findMany({
        where: {
            userId,
            ...(isActive !== undefined && { isActive }),
            ...(type && { type }),
            ...(costNature && { costNature }),
            ...(accountId && { accountId }),
            ...(categoryId && { categoryId }),
            ...(isVariableAmount !== undefined && { isVariableAmount }),
            ...(search && {
                description: { contains: search, mode: 'insensitive' },
            }),
        },
        select: recurringRuleSelect,
        orderBy: [{ isActive: 'desc' }, { dayOfMonth: 'asc' }, { description: 'asc' }],
    });

    let activeCount = 0;
    let inactiveCount = 0;
    let monthlyExpectedIncomeCents = 0;
    let monthlyExpectedExpenseCents = 0;

    for (const rule of rules) {
        if (rule.isActive) {
            activeCount += 1;
            if (rule.type === 'INCOME') {
                monthlyExpectedIncomeCents += rule.expectedAmountCents;
            } else if (rule.type === 'EXPENSE') {
                monthlyExpectedExpenseCents += rule.expectedAmountCents;
            }
        } else {
            inactiveCount += 1;
        }
    }

    return {
        recurringRules: rules.map(formatRecurringRule),
        summary: {
            activeCount,
            inactiveCount,
            monthlyExpectedIncomeCents,
            monthlyExpectedExpenseCents,
            monthlyExpectedNetCents:
                monthlyExpectedIncomeCents - monthlyExpectedExpenseCents,
        },
    };
}

export async function listRecurringAlertsService(
    userId: string,
    query: ListRecurringAlertsQuery,
) {
    const { daysAhead, includeOverdue } = query;

    const todayStr = formatDateOnly(new Date());
    const todayUtc = parseDateOnly(todayStr);
    const limitUtc = new Date(todayUtc.getTime() + daysAhead * MS_PER_DAY);

    const rules = await prisma.recurringRule.findMany({
        where: {
            userId,
            isActive: true,
            cancelReminderDate: {
                not: null,
                lte: limitUtc,
                ...(includeOverdue ? {} : { gte: todayUtc }),
            },
        },
        select: recurringRuleSelect,
        orderBy: [{ cancelReminderDate: 'asc' }, { description: 'asc' }],
    });

    const alerts = rules.map((rule) => {
        const reminderDate = rule.cancelReminderDate!;
        const daysUntilReminder = Math.round(
            (reminderDate.getTime() - todayUtc.getTime()) / MS_PER_DAY,
        );

        const urgency: 'OVERDUE' | 'TODAY' | 'UPCOMING' =
            daysUntilReminder < 0
                ? 'OVERDUE'
                : daysUntilReminder === 0
                    ? 'TODAY'
                    : 'UPCOMING';

        return {
            rule: formatRecurringRule(rule),
            cancelReminderDate: formatDateOnly(reminderDate),
            daysUntilReminder,
            urgency,
        };
    });

    return {
        referenceDate: todayStr,
        daysAhead,
        alerts,
    };
}

export async function getRecurringRuleByIdService(
    userId: string,
    ruleId: string,
) {
    const rule = await prisma.recurringRule.findFirst({
        where: { id: ruleId, userId },
        select: recurringRuleSelect,
    });

    if (!rule) {
        throw new AppError('Regra de recorrência não encontrada.', 404);
    }

    return formatRecurringRule(rule);
}

export async function createRecurringRuleService(
    userId: string,
    body: CreateRecurringRuleBody,
) {
    const {
        accountId,
        categoryId,
        subcategoryId,
        merchantId,
        description,
        type,
        costNature,
        expectedAmountCents,
        isVariableAmount,
        dayOfMonth,
        startDate,
        endDate,
        cancelReminderDate,
        isActive,
    } = body;

    await validateAccount(userId, accountId, type);
    await validateCategory(userId, categoryId, type);

    if (subcategoryId) {
        await validateSubcategory(userId, subcategoryId, categoryId);
    }

    if (merchantId) {
        await validateMerchant(userId, merchantId);
    }

    const created = await prisma.recurringRule.create({
        data: {
            userId,
            accountId,
            categoryId,
            subcategoryId: subcategoryId ?? null,
            merchantId: merchantId ?? null,
            description,
            type,
            costNature: type === 'INCOME' ? 'FIXED' : costNature,
            expectedAmountCents,
            isVariableAmount,
            dayOfMonth,
            startDate: parseDateOnly(startDate),
            endDate: endDate ? parseDateOnly(endDate) : null,
            cancelReminderDate: cancelReminderDate
                ? parseDateOnly(cancelReminderDate)
                : null,
            isActive,
        },
        select: recurringRuleSelect,
    });

    return formatRecurringRule(created);
}

export async function updateRecurringRuleService(
    userId: string,
    ruleId: string,
    body: UpdateRecurringRuleBody,
) {
    const {
        accountId,
        categoryId,
        subcategoryId,
        merchantId,
        description,
        costNature,
        expectedAmountCents,
        isVariableAmount,
        dayOfMonth,
        startDate,
        endDate,
        cancelReminderDate,
    } = body;

    const existing = await prisma.recurringRule.findFirst({
        where: { id: ruleId, userId },
    });

    if (!existing) {
        throw new AppError('Regra de recorrência não encontrada.', 404);
    }

    if (existing.type !== 'INCOME' && existing.type !== 'EXPENSE') {
        throw new AppError('Tipo de recorrência não suportado para edição.', 400);
    }

    const ruleType = existing.type;

    if (accountId !== undefined && accountId !== existing.accountId) {
        await validateAccount(userId, accountId, ruleType);
    }

    const effectiveCategoryId = categoryId ?? existing.categoryId;

    if (categoryId !== undefined && categoryId !== existing.categoryId) {
        await validateCategory(userId, categoryId, ruleType);
    }

    const effectiveSubcategoryId =
        subcategoryId !== undefined ? subcategoryId : existing.subcategoryId;

    if (effectiveSubcategoryId !== null) {
        const subcategoryChanged =
            subcategoryId !== undefined && subcategoryId !== existing.subcategoryId;
        const categoryChanged =
            categoryId !== undefined && categoryId !== existing.categoryId;

        if (subcategoryChanged) {
            await validateSubcategory(
                userId,
                effectiveSubcategoryId,
                effectiveCategoryId,
            );
        } else if (categoryChanged) {
            const currentSubcategory = await prisma.subcategory.findFirst({
                where: { id: effectiveSubcategoryId, userId },
                select: { categoryId: true },
            });

            if (
                !currentSubcategory ||
                currentSubcategory.categoryId !== effectiveCategoryId
            ) {
                throw new AppError(
                    'A subcategoria atual não pertence à nova categoria selecionada. Envie uma subcategoria compatível ou null.',
                    400,
                );
            }
        }
    }

    if (
        merchantId !== undefined &&
        merchantId !== null &&
        merchantId !== existing.merchantId
    ) {
        await validateMerchant(userId, merchantId);
    }

    const nextStartDate =
        startDate !== undefined ? parseDateOnly(startDate) : existing.startDate;
    const nextEndDate =
        endDate !== undefined
            ? endDate === null
                ? null
                : parseDateOnly(endDate)
            : existing.endDate;

    if (nextEndDate && nextEndDate < nextStartDate) {
        throw new AppError('endDate não pode ser anterior a startDate.', 400);
    }

    const nextCancelReminderDate =
        cancelReminderDate !== undefined
            ? cancelReminderDate === null
                ? null
                : parseDateOnly(cancelReminderDate)
            : undefined;

    const updated = await prisma.recurringRule.update({
        where: { id: ruleId },
        data: {
            ...(accountId !== undefined && { accountId }),
            ...(categoryId !== undefined && { categoryId }),
            ...(subcategoryId !== undefined && { subcategoryId }),
            ...(merchantId !== undefined && { merchantId }),
            ...(description !== undefined && { description }),
            ...(costNature !== undefined &&
                ruleType === 'EXPENSE' && { costNature }),
            ...(expectedAmountCents !== undefined && { expectedAmountCents }),
            ...(isVariableAmount !== undefined && { isVariableAmount }),
            ...(dayOfMonth !== undefined && { dayOfMonth }),
            ...(startDate !== undefined && { startDate: nextStartDate }),
            ...(endDate !== undefined && { endDate: nextEndDate }),
            ...(nextCancelReminderDate !== undefined && {
                cancelReminderDate: nextCancelReminderDate,
            }),
        },
        select: recurringRuleSelect,
    });

    return formatRecurringRule(updated);
}

export async function updateRecurringRuleStatusService(
    userId: string,
    ruleId: string,
    body: UpdateRecurringRuleStatusBody,
) {
    const existing = await prisma.recurringRule.findFirst({
        where: { id: ruleId, userId },
        select: { id: true },
    });

    if (!existing) {
        throw new AppError('Regra de recorrência não encontrada.', 404);
    }

    const updated = await prisma.recurringRule.update({
        where: { id: ruleId },
        data: { isActive: body.isActive },
        select: recurringRuleSelect,
    });

    return formatRecurringRule(updated);
}

export async function deleteRecurringRuleService(
    userId: string,
    ruleId: string,
) {
    const existing = await prisma.recurringRule.findFirst({
        where: { id: ruleId, userId },
        select: { id: true },
    });

    if (!existing) {
        throw new AppError('Regra de recorrência não encontrada.', 404);
    }

    await prisma.recurringRule.delete({
        where: { id: ruleId },
    });
}

/**
 * Gera de forma idempotente os lançamentos das recorrências ativas para o mês YYYY-MM.
 * Verifica idempotência por transactionDate no mês para cobrir corretamente contas e cartões.
 */
export async function generateRecurringTransactionsService(
    userId: string,
    body: GenerateRecurringBody,
) {
    const { month, ruleIds } = body;
    const [year, monthNumber] = month.split('-').map(Number);

    const monthStart = new Date(Date.UTC(year, monthNumber - 1, 1));
    const nextMonthStart = new Date(Date.UTC(year, monthNumber, 1));

    const rules = await prisma.recurringRule.findMany({
        where: {
            userId,
            isActive: true,
            ...(ruleIds && { id: { in: ruleIds } }),
        },
        include: {
            account: {
                select: {
                    id: true,
                    type: true,
                    closingDay: true,
                    dueDay: true,
                    isArchived: true,
                },
            },
        },
        orderBy: [{ dayOfMonth: 'asc' }, { description: 'asc' }],
    });

    const existingTransactions =
        rules.length > 0
            ? await prisma.transaction.findMany({
                where: {
                    userId,
                    recurringRuleId: { in: rules.map((r) => r.id) },
                    transactionDate: {
                        gte: monthStart,
                        lt: nextMonthStart,
                    },
                },
                select: { recurringRuleId: true },
            })
            : [];

    const alreadyGeneratedRuleIds = new Set(
        existingTransactions
            .map((tx) => tx.recurringRuleId)
            .filter((value): value is string => value !== null),
    );

    const created: Array<{
        id: string;
        recurringRuleId: string | null;
        description: string;
        type: 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'INVOICE_PAYMENT';
        costNature: 'FIXED' | 'VARIABLE' | 'SUBSCRIPTION' | 'SEASONAL' | null;
        amountCents: number;
        transactionDate: string;
        dueDate: string;
        status: 'PENDING' | 'PAID' | 'OVERDUE' | 'CANCELLED';
        invoiceId: string | null;
        notes: string | null;
    }> = [];

    const skipped: Array<{
        ruleId: string;
        description: string;
        reason:
        | 'ALREADY_GENERATED'
        | 'OUT_OF_DATE_RANGE'
        | 'ARCHIVED_ACCOUNT'
        | 'INVOICE_UNAVAILABLE';
        message: string;
    }> = [];

    for (const rule of rules) {
        if (alreadyGeneratedRuleIds.has(rule.id)) {
            skipped.push({
                ruleId: rule.id,
                description: rule.description,
                reason: 'ALREADY_GENERATED',
                message: `Lançamento já gerado para ${month}.`,
            });
            continue;
        }

        if (rule.account.isArchived) {
            skipped.push({
                ruleId: rule.id,
                description: rule.description,
                reason: 'ARCHIVED_ACCOUNT',
                message: 'A conta vinculada a esta recorrência está arquivada.',
            });
            continue;
        }

        const occurrenceDate = buildClampedUtcDate(year, monthNumber, rule.dayOfMonth);

        if (
            occurrenceDate < rule.startDate ||
            (rule.endDate !== null && occurrenceDate > rule.endDate)
        ) {
            skipped.push({
                ruleId: rule.id,
                description: rule.description,
                reason: 'OUT_OF_DATE_RANGE',
                message: `A ocorrência (${formatDateOnly(occurrenceDate)}) está fora do período de vigência da regra.`,
            });
            continue;
        }

        try {
            const txResult = await prisma.$transaction(async (tx) => {
                // Revalidação dentro da transação contra chamadas concorrentes
                const duplicate = await tx.transaction.findFirst({
                    where: {
                        userId,
                        recurringRuleId: rule.id,
                        transactionDate: {
                            gte: monthStart,
                            lt: nextMonthStart,
                        },
                    },
                    select: { id: true },
                });

                if (duplicate) {
                    return null;
                }

                const targetInvoice =
                    rule.account.type === 'CREDIT_CARD'
                        ? (
                            await resolveInvoicesForInstallments(
                                tx,
                                userId,
                                rule.account,
                                occurrenceDate,
                                1,
                            )
                        )[0]
                        : null;

                return tx.transaction.create({
                    data: {
                        userId,
                        accountId: rule.accountId,
                        invoiceId: targetInvoice?.id ?? null,
                        categoryId: rule.categoryId,
                        subcategoryId: rule.subcategoryId,
                        merchantId: rule.merchantId,
                        recurringRuleId: rule.id,
                        description: rule.description,
                        type: rule.type,
                        costNature: rule.type === 'EXPENSE' ? rule.costNature : null,
                        amountCents: rule.expectedAmountCents,
                        transactionDate: occurrenceDate,
                        dueDate: targetInvoice ? targetInvoice.dueDate : occurrenceDate,
                        status: 'PENDING',
                        paidAt: null,
                        notes: rule.isVariableAmount
                            ? 'Valor estimado (variável) — confirme o valor real da conta.'
                            : null,
                    },
                    select: {
                        id: true,
                        recurringRuleId: true,
                        description: true,
                        type: true,
                        costNature: true,
                        amountCents: true,
                        transactionDate: true,
                        dueDate: true,
                        status: true,
                        invoiceId: true,
                        notes: true,
                    },
                });
            });

            if (!txResult) {
                skipped.push({
                    ruleId: rule.id,
                    description: rule.description,
                    reason: 'ALREADY_GENERATED',
                    message: `Lançamento já gerado para ${month}.`,
                });
                continue;
            }

            created.push({
                ...txResult,
                transactionDate: formatDateOnly(txResult.transactionDate),
                dueDate: formatDateOnly(txResult.dueDate),
            });
        } catch (error) {
            if (error instanceof AppError) {
                skipped.push({
                    ruleId: rule.id,
                    description: rule.description,
                    reason: 'INVOICE_UNAVAILABLE',
                    message: error.message,
                });
                continue;
            }
            throw error;
        }
    }

    return {
        month,
        summary: {
            evaluatedCount: rules.length,
            createdCount: created.length,
            skippedCount: skipped.length,
        },
        created,
        skipped,
    };
}