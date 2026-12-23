import { describe, it, expect } from 'vitest';
import {
    digitsOnly,
    formatRibuanId,
    parseRibuanId,
    nominalApiToInput,
} from '../utils/formatRupiahInput';

describe('formatRupiahInput utils', () => {
    it('strips non-digit characters in digitsOnly', () => {
        expect(digitsOnly('Rp 150.000,-')).toBe('150000');
        expect(digitsOnly(null)).toBe('');
        expect(digitsOnly('')).toBe('');
    });

    it('formats Indonesian thousand separators in formatRibuanId', () => {
        expect(formatRibuanId('10000')).toBe('10.000');
        expect(formatRibuanId('1500000')).toBe('1.500.000');
        expect(formatRibuanId('000500')).toBe('500');
        expect(formatRibuanId('')).toBe('');
    });

    it('parses formatted strings back to integers in parseRibuanId', () => {
        expect(parseRibuanId('1.250.000')).toBe(1250000);
        expect(parseRibuanId('Rp 75.000')).toBe(75000);
        expect(parseRibuanId('')).toBe(0);
    });

    it('converts API numeric values to input display in nominalApiToInput', () => {
        expect(nominalApiToInput(250000)).toBe('250.000');
        expect(nominalApiToInput('50000')).toBe('50.000');
        expect(nominalApiToInput(0)).toBe('');
        expect(nominalApiToInput(null)).toBe('');
    });
});
