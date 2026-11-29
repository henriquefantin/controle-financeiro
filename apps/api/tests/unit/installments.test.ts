import { describe, expect, it } from 'vitest';
import {
    addMonthsClamped,
    buildClampedUtcDate,
    formatDateOnly,
    parseDateOnly,
} from '../../src/services/InvoiceService.js';
import { splitAmountCents } from '../../src/services/TransactionService.js';

describe('Parcelamento — divisão exata de centavos (splitAmountCents)', () => {
    it('divide valores exatos em parcelas iguais', () => {
        expect(splitAmountCents(12000, 4)).toEqual([3000, 3000, 3000, 3000]);
    });

    it('aloca o resto de centavos na 1ª parcela em divisões ímpares (R$ 100 em 3x)', () => {
        const parts = splitAmountCents(10000, 3);

        expect(parts).toEqual([3334, 3333, 3333]);
        expect(parts.reduce((acc, v) => acc + v, 0)).toBe(10000);
    });

    it('trata metade de valor ímpar (R$ 165,51 em 2x -> 82,76 e 82,75)', () => {
        const parts = splitAmountCents(16551, 2);

        expect(parts).toEqual([8276, 8275]);
        expect(parts.reduce((acc, v) => acc + v, 0)).toBe(16551);
    });

    it('mantém soma exata em parcelamentos longos (21x de R$ 5.000,00)', () => {
        const parts = splitAmountCents(500000, 21);

        expect(parts).toHaveLength(21);
        expect(parts[0]).toBe(23820); // 23809 + 11 de resto
        expect(parts[1]).toBe(23809);
        expect(parts.reduce((acc, v) => acc + v, 0)).toBe(500000);
    });

    it('retorna array unitário para compra à vista (1x)', () => {
        expect(splitAmountCents(4990, 1)).toEqual([4990]);
    });
});

describe('Calendário — clamping de datas e ausência de distorção de fuso', () => {
    it('preserva YYYY-MM-DD no round-trip parseDateOnly -> formatDateOnly', () => {
        const parsed = parseDateOnly('2026-10-05');
        expect(formatDateOnly(parsed)).toBe('2026-10-05');
    });

    it('ajusta dia 31 em meses curtos sem perder o dia 31 nos meses longos', () => {
        const base = parseDateOnly('2026-01-31');

        expect(formatDateOnly(addMonthsClamped(base, 0))).toBe('2026-01-31');
        expect(formatDateOnly(addMonthsClamped(base, 1))).toBe('2026-02-28');
        expect(formatDateOnly(addMonthsClamped(base, 2))).toBe('2026-03-31');
        expect(formatDateOnly(addMonthsClamped(base, 3))).toBe('2026-04-30');
    });

    it('respeita 29 de fevereiro em anos bissextos', () => {
        expect(formatDateOnly(buildClampedUtcDate(2028, 2, 31))).toBe('2028-02-29');
        expect(formatDateOnly(buildClampedUtcDate(2026, 2, 31))).toBe('2026-02-28');
    });
});