import { describe, it, expect, beforeEach } from 'vitest';
import {
    DEFAULT_DIVISIS,
    DIVISI_IMAGE_PRESETS,
    ALL_DIVISION_MODULES,
    getCachedDivisis,
    setCachedDivisis,
} from '../utils/divisiConfig.jsx';

describe('divisiConfig', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('uses compressed .webp images for all default divisis and presets', () => {
        for (const div of DEFAULT_DIVISIS) {
            expect(div.card_image).toMatch(/\.webp$/i);
        }
        for (const preset of DIVISI_IMAGE_PRESETS) {
            expect(preset.value).toMatch(/\.webp$/i);
        }
    });

    it('generates correct module paths for logistik vs other divisions', () => {
        const inv = ALL_DIVISION_MODULES.find((m) => m.key === 'inventory');
        const logInv = ALL_DIVISION_MODULES.find((m) => m.key === 'inventory_logistik');

        expect(inv.getPath('/super_admin', 'it')).toBe('/super_admin/it/inventory');
        expect(inv.getPath('/super_admin', 'logistik')).toBe('/super_admin/logistik/inventory-umum');
        expect(logInv.getPath('/super_admin', 'logistik')).toBe('/super_admin/logistik/inventory');
    });

    it('caches and restores division list via localStorage', () => {
        expect(getCachedDivisis()).toEqual(DEFAULT_DIVISIS);

        const custom = [{ id: 99, name: 'Engineering', slug: 'engineering', is_active: true }];
        setCachedDivisis(custom);
        expect(getCachedDivisis()).toEqual(custom);
    });
});
