import { describe, it, expect, beforeEach } from 'vitest';
import {
    getBasePathFromRole,
    getInventoryDivisiFromPath,
    inventoryListPath,
} from '../utils/inventoryRoute';
import { tokenManager } from '../utils/tokenManager';

describe('inventoryRoute utils', () => {
    it('maps roles to base paths accurately', () => {
        expect(getBasePathFromRole('super_admin')).toBe('/super_admin');
        expect(getBasePathFromRole('user')).toBe('/user');
        expect(getBasePathFromRole('admin')).toBe('/admin');
    });

    it('extracts division slug from pathname and falls back to it', () => {
        expect(getInventoryDivisiFromPath('/super_admin/service/inventory')).toBe('service');
        expect(getInventoryDivisiFromPath('/admin/kontraktor/inventory/tambah')).toBe('kontraktor');
        expect(getInventoryDivisiFromPath('/super_admin/dashboard')).toBe('it');
    });

    it('builds inventoryListPath cleanly', () => {
        expect(inventoryListPath('super_admin', 'purchasing')).toBe('/super_admin/purchasing/inventory');
    });
});

describe('tokenManager', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('stores token, expiry, rememberMe, and normalizes user role', () => {
        const exp = new Date(Date.now() + 3600 * 1000).toISOString();
        tokenManager.setToken('abc-token', exp, true, {
            id: 1,
            name: 'Tester',
            role: 'Super Admin',
        });

        expect(tokenManager.getToken()).toBe('abc-token');
        expect(tokenManager.getExpiresAt()).toBe(exp);
        expect(tokenManager.getRememberMe()).toBe(true);
        expect(tokenManager.getUser().role).toBe('super_admin');
    });
});
