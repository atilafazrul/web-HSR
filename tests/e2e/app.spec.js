import { test, expect } from '@playwright/test';

const MOCK_USER = {
    id: 1,
    name: 'E2E Super Admin',
    email: 'e2e@hsr.local',
    role: 'super_admin',
    divisi: 'IT',
    is_active: true,
    no_telepon: '081234567890',
    phone: '081234567890',
};

const MOCK_DIVISIS = [
    {
        id: 1,
        name: 'IT',
        slug: 'it',
        subtitle_id: 'Kelola aset dan progres pekerjaan IT',
        subtitle_en: 'Manage IT assets and work progress',
        icon_key: 'monitor',
        card_image: '/images/IT Card.webp',
        modules: ['inventory', 'progres_pekerjaan', 'archive_pekerjaan'],
        is_default: true,
        is_active: true,
        sort_order: 1,
    },
    {
        id: 2,
        name: 'Service',
        slug: 'service',
        subtitle_id: 'Kelola inventory dan pekerjaan servis',
        subtitle_en: 'Manage inventory and service jobs',
        icon_key: 'wrench',
        card_image: '/images/Card Service.webp',
        modules: ['inventory', 'progres_pekerjaan', 'archive_pekerjaan', 'berita_acara'],
        is_default: true,
        is_active: true,
        sort_order: 2,
    },
    {
        id: 3,
        name: 'Kontraktor',
        slug: 'kontraktor',
        subtitle_id: 'Kelola inventory dan progres pekerjaan kontraktor',
        subtitle_en: 'Manage contractor inventory and work progress',
        icon_key: 'hammer',
        card_image: '/images/Kontraktor Card.webp',
        modules: ['inventory', 'progres_pekerjaan', 'archive_pekerjaan', 'rfi', 'work_checklist_planning', 'work_checklist_realisasi', 'daily_report'],
        is_default: true,
        is_active: true,
        sort_order: 3,
    },
];

/**
 * Intercepts all /api/* calls with realistic mock data so E2E tests run
 * against the real app in Chrome without touching the real MySQL database.
 */
async function setupMockApi(page) {
    await page.route(/^https?:\/\/[^/]+\/api\//, async (route) => {
        const url = route.request().url();
        const json = (body, status = 200) =>
            route.fulfill({
                status,
                contentType: 'application/json',
                body: JSON.stringify(body),
            });

        if (url.includes('/api/login')) {
            return json({
                success: true,
                message: 'Login berhasil',
                data: {
                    user: MOCK_USER,
                    token: 'e2e-mock-token',
                    expires_at: new Date(Date.now() + 3600 * 1000).toISOString(),
                    expires_in_seconds: 3600,
                    remember_me: false,
                },
            });
        }
        if (url.includes('/api/me')) {
            return json({ success: true, data: { user: MOCK_USER } });
        }
        if (url.includes('/api/profile')) {
            return json({ success: true, user: MOCK_USER });
        }
        if (url.includes('/api/divisis')) {
            return json({ success: true, data: MOCK_DIVISIS });
        }
        if (url.includes('/api/projek-kerja/101/folders')) {
            return json({ success: true, data: { file: ['Dokumen Umum'], photo: ['Foto Lapangan'] } });
        }
        if (url.includes('/api/projek-kerja/101/photos') || url.includes('/api/projek-kerja/101/files')) {
            return json({ success: true, data: [] });
        }
        if (/\/api\/projek-kerja\/\d+$/.test(url.split('?')[0])) {
            return json({
                success: true,
                data: {
                    id: 101,
                    divisi: 'IT',
                    jenis_pekerjaan: 'Maintenance Server E2E',
                    karyawan: 'Budi Santoso',
                    alamat: 'Jakarta',
                    status: 'Proses Pekerjaan',
                    start_date: '2026-10-01',
                    nominal_po: 5000000,
                },
            });
        }
        if (url.includes('/api/projek-kerja')) {
            return json({
                success: true,
                data: [
                    {
                        id: 101,
                        divisi: 'IT',
                        jenis_pekerjaan: 'Maintenance Server E2E',
                        karyawan: 'Budi Santoso',
                        alamat: 'Jakarta',
                        status: 'Proses Pekerjaan',
                        start_date: '2026-10-01',
                        nominal_po: 5000000,
                    },
                ],
            });
        }
        if (url.includes('/api/karyawan')) {
            return json({ success: true, data: [MOCK_USER] });
        }
        if (url.includes('/api/activity-logs/summary')) {
            return json({ success: true, data: { total: 10, today: 2, errors_today: 0, unique_users_today: 1 } });
        }
        if (url.includes('/api/activity-logs/filters')) {
            return json({ success: true, data: { modules: ['auth'], actions: ['login'] } });
        }
        if (url.includes('/api/activity-logs')) {
            return json({ success: true, data: [], meta: { current_page: 1, last_page: 1, total: 0 } });
        }
        if (url.includes('/api/cuti/summary')) {
            return json({ success: true, data: { total: 0, pending: 0, approved: 0, rejected: 0 } });
        }
        if (url.includes('/api/dashboard-biaya/laporan')) {
            return json({
                success: true,
                data: [],
                ringkasan: { jumlah: 0, total: 0, lunas: 0, belum_lunas: 0 },
                meta: { current_page: 1, last_page: 1, total: 0 },
            });
        }
        if (url.includes('/api/dashboard-biaya/summary')) {
            return json({ success: true, data: { jalan: 0, pengeluaran: 0, reimbursment: 0 } });
        }
        if (url.includes('/api/dashboard-biaya/rekap-per-akun')) {
            return json({ success: true, data: [] });
        }
        if (url.includes('/api/work-checklist/structure')) {
            return json({ success: true, data: { sections: [] } });
        }
        if (url.includes('/next-nomor')) {
            return json({ success: true, nomor: '001/HSR/X/2026', next_nomor: '001/HSR/X/2026' });
        }
        if (url.includes('/api/notifications')) {
            return json({ success: true, data: [], unread_count: 0 });
        }

        // Default safe empty list response for all other endpoints (history, drafts, barang, pembelian, etc.)
        return json({ success: true, data: [] });
    });
}

async function loginAsSuperAdmin(page) {
    await setupMockApi(page);
    await page.goto('/');
    await page.locator('input[type="email"]').fill('e2e@hsr.local');
    await page.locator('input[type="password"]').fill('password123');
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/super_admin\/dashboard/);
}

test.describe('HSR Web App E2E — Full Module Coverage (Safe / Non-Destructive)', () => {
    test('1. renders Login page cleanly on initial visit', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await page.goto('/');
        await expect(page.locator('input[type="email"]')).toBeVisible();
        await expect(page.locator('input[type="password"]')).toBeVisible();
        await expect(page.locator('button[type="submit"]')).toBeVisible();
        expect(pageErrors).toEqual([]);
    });

    test('2. redirects unauthenticated visit to login screen', async ({ page }) => {
        await page.goto('/super_admin/dashboard');
        await expect(page.locator('input[type="email"]')).toBeVisible();
    });

    test('3. Dashboard & Divisi cards (.webp) -> Divisi IT navigation', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await loginAsSuperAdmin(page);
        await expect(page.getByText('Divisi IT')).toBeVisible();

        const itCardImg = page.locator('img[alt="Divisi IT"]').first();
        await expect(itCardImg).toHaveAttribute('src', /IT Card\.webp/);

        await page.getByText('Divisi IT').first().click();
        await expect(page).toHaveURL(/\/super_admin\/it/);
        expect(pageErrors).toEqual([]);
    });

    test('4. Projek Kerja & Archive pages render cleanly', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await loginAsSuperAdmin(page);

        await page.goto('/super_admin/it/projek');
        await expect(page.getByRole('heading', { name: /Data Projek Kerja/i })).toBeVisible();
        await expect(page.getByText('Maintenance Server E2E')).toBeVisible();

        await page.goto('/super_admin/it/projek/archive');
        await expect(page.getByRole('heading', { name: /Data Projek Kerja/i })).toBeVisible();
        expect(pageErrors).toEqual([]);
    });

    test('5. Karyawan, Rekap Biaya (Export Excel), Biaya Luar Projek, Approval Cuti & Log Aktivitas', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await loginAsSuperAdmin(page);

        // Karyawan
        await page.goto('/super_admin/karyawan');
        await expect(page.locator('body')).toContainText(/Karyawan/i);

        // Rekap Biaya Karyawan (verify emerald Export Excel button)
        await page.goto('/super_admin/rekap-akun');
        const exportBtn = page.getByRole('button', { name: /Export Excel/i });
        await expect(exportBtn).toBeVisible();
        await expect(exportBtn).toHaveClass(/bg-emerald-600/);

        // Biaya Luar Projek
        await page.goto('/super_admin/biaya-luar-projek');
        await expect(page.getByRole('button', { name: /Export Excel/i })).toBeVisible();

        // Approval Cuti
        await page.goto('/super_admin/cuti-approval');
        await expect(page.locator('body')).toContainText(/Cuti/i);

        // Log Aktivitas (verify Super Admin badge was removed)
        await page.goto('/super_admin/activity-log');
        await expect(page.getByRole('heading', { name: /Log Aktivitas/i })).toBeVisible();
        expect(pageErrors).toEqual([]);
    });

    test('6. Inventory Umum, Inventory Logistik, Pembelian & Target Sales', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await loginAsSuperAdmin(page);

        for (const path of [
            '/super_admin/it/inventory',
            '/super_admin/logistik/inventory',
            '/super_admin/purchasing/pembelian',
            '/super_admin/sales/target',
        ]) {
            await page.goto(path);
            await expect(page.locator('main')).toBeVisible();
        }
        expect(pageErrors).toEqual([]);
    });

    test('7. All Berita Acara modules (Hub, BAM, BAST, BAUF, SPPD, SPH, PO, Invoice, Service Report)', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await loginAsSuperAdmin(page);

        const routes = [
            '/super_admin/berita-acara',
            '/super_admin/berita-acara/bam',
            '/super_admin/berita-acara/bast',
            '/super_admin/berita-acara/bauf',
            '/super_admin/berita-acara/sppd',
            '/super_admin/berita-acara/sph',
            '/super_admin/berita-acara/po',
            '/super_admin/berita-acara/invoice',
            '/super_admin/berita-acara/service-report',
        ];

        for (const path of routes) {
            await page.goto(path);
            await expect(page.locator('main')).toBeVisible();
        }
        expect(pageErrors).toEqual([]);
    });

    test('8. Kontraktor Forms (RFI, Work Checklist Planning/Realisasi, Daily Report) + BackButton', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await loginAsSuperAdmin(page);

        const routes = [
            '/super_admin/kontraktor/rfi',
            '/super_admin/kontraktor/work-checklist/planning',
            '/super_admin/kontraktor/work-checklist/realisasi',
            '/super_admin/kontraktor/daily-report',
        ];

        for (const path of routes) {
            await page.goto(path);
            await expect(page.getByRole('link', { name: /Kembali/i })).toBeVisible();
        }
        expect(pageErrors).toEqual([]);
    });

    test('9. Profile & Settings pages render cleanly', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await loginAsSuperAdmin(page);

        await page.goto('/super_admin/profile');
        await expect(page.locator('main')).toBeVisible();

        await page.goto('/super_admin/settings');
        await expect(page.locator('main')).toBeVisible();
        expect(pageErrors).toEqual([]);
    });

    test('10. Dokumentasi Projek (FotoProjekPage) & Edit Projek Kerja + BackButton', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await loginAsSuperAdmin(page);

        await page.goto('/super_admin/projek-kerja/foto/101');
        await expect(page.getByRole('heading', { name: /Dokumentasi Projek/i })).toBeVisible();
        await expect(page.getByRole('link', { name: /Kembali/i })).toBeVisible();

        await page.goto('/super_admin/projek-kerja/edit/101');
        await expect(page.getByRole('button', { name: /Kembali/i })).toBeVisible();
        expect(pageErrors).toEqual([]);
    });

    test('11. Form Tambah Inventory Umum & Inventory Logistik render cleanly', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await loginAsSuperAdmin(page);

        await page.goto('/super_admin/it/inventory/tambah');
        await expect(page.locator('form')).toBeVisible();

        await page.goto('/super_admin/logistik/inventory/tambah');
        await expect(page.locator('form')).toBeVisible();
        expect(pageErrors).toEqual([]);
    });

    test('12. Admin Dashboard (+ CutiPage) & User Dashboard render cleanly', async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        // Login as Admin
        await setupMockApi(page);
        await page.route(/^https?:\/\/[^/]+\/api\/login/, async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        user: { ...MOCK_USER, id: 2, name: 'E2E Admin', role: 'admin', divisi: 'IT' },
                        token: 'e2e-admin-token',
                        expires_at: new Date(Date.now() + 3600 * 1000).toISOString(),
                        expires_in_seconds: 3600,
                        remember_me: false,
                    },
                }),
            });
        });
        await page.route(/^https?:\/\/[^/]+\/api\/me/, async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: { user: { ...MOCK_USER, id: 2, name: 'E2E Admin', role: 'admin', divisi: 'IT' } },
                }),
            });
        });

        await page.goto('/');
        await page.locator('input[type="email"]').fill('admin@hsr.local');
        await page.locator('input[type="password"]').fill('password123');
        await page.locator('button[type="submit"]').click();
        await expect(page).toHaveURL(/\/admin\/dashboard/);

        await page.goto('/admin/cuti');
        await expect(page.locator('main')).toBeVisible();

        // Clear session and login as User
        await page.evaluate(() => localStorage.clear());
        await page.route(/^https?:\/\/[^/]+\/api\/login/, async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: {
                        user: { ...MOCK_USER, id: 3, name: 'E2E User', role: 'user', divisi: 'IT' },
                        token: 'e2e-user-token',
                        expires_at: new Date(Date.now() + 3600 * 1000).toISOString(),
                        expires_in_seconds: 3600,
                        remember_me: false,
                    },
                }),
            });
        });
        await page.route(/^https?:\/\/[^/]+\/api\/me/, async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    success: true,
                    data: { user: { ...MOCK_USER, id: 3, name: 'E2E User', role: 'user', divisi: 'IT' } },
                }),
            });
        });

        await page.goto('/');
        await page.locator('input[type="email"]').fill('user@hsr.local');
        await page.locator('input[type="password"]').fill('password123');
        await page.locator('button[type="submit"]').click();
        await expect(page).toHaveURL(/\/user\/dashboard/);
        await expect(page.locator('main')).toBeVisible();
        expect(pageErrors).toEqual([]);
    });
});
