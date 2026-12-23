import { describe, it, expect } from 'vitest';
import {
    assertNoDuplicateBiayaItems,
    assertNoDuplicateDashboardBiaya,
} from '../utils/biayaDuplicateValidation';

describe('biayaDuplicateValidation', () => {
    it('throws on duplicate project cost items on or after enforce date', () => {
        const rows = [
            { created_at: '2026-09-01T08:00:00+07:00', nominal: 50000, keterangan: 'Bensin' },
            { created_at: '2026-09-01T14:00:00+07:00', nominal: 50000, keterangan: ' bensin ' },
        ];

        expect(() => assertNoDuplicateBiayaItems(rows, 'Biaya Jalan')).toThrow(/Duplikat Biaya Jalan/);
    });

    it('allows distinct project cost items on the same day', () => {
        const rows = [
            { created_at: '2026-09-01T08:00:00+07:00', nominal: 50000, keterangan: 'Bensin' },
            { created_at: '2026-09-01T14:00:00+07:00', nominal: 25000, keterangan: 'Tol' },
        ];

        expect(() => assertNoDuplicateBiayaItems(rows, 'Biaya Jalan')).not.toThrow();
    });

    it('skips duplicate check for legacy dates before 2026-08-24', () => {
        const rows = [
            { created_at: '2026-07-10T08:00:00+07:00', nominal: 50000, keterangan: 'Bensin' },
            { created_at: '2026-07-10T10:00:00+07:00', nominal: 50000, keterangan: 'Bensin' },
        ];

        expect(() => assertNoDuplicateBiayaItems(rows, 'Biaya Jalan')).not.toThrow();
    });

    it('detects duplicate dashboard cost unless excluded by id', () => {
        const existing = [
            {
                id: 10,
                kategori: 'jalan',
                nominal: 100000,
                keterangan: 'Parkir Bandara',
                created_at: '2026-09-10T09:00:00+07:00',
            },
        ];

        expect(() =>
            assertNoDuplicateDashboardBiaya(existing, {
                kategori: 'jalan',
                nominal: 100000,
                keterangan: 'parkir bandara',
                createdAt: '2026-09-10T15:00:00+07:00',
            })
        ).toThrow(/Duplikat Biaya Jalan/);

        expect(() =>
            assertNoDuplicateDashboardBiaya(existing, {
                kategori: 'jalan',
                nominal: 100000,
                keterangan: 'parkir bandara',
                createdAt: '2026-09-10T15:00:00+07:00',
                excludeId: 10,
            })
        ).not.toThrow();
    });
});
