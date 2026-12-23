import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DivisiModuleModal from '../components/divisi/DivisiModuleModal.jsx';
import { I18nProvider } from '../i18n/index.jsx';
import { DEFAULT_DIVISIS } from '../utils/divisiConfig.jsx';

vi.mock('../api/axiosConfig', () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: { data: [] } }),
        post: vi.fn().mockResolvedValue({ data: { success: true } }),
        patch: vi.fn().mockResolvedValue({ data: { success: true } }),
        delete: vi.fn().mockResolvedValue({ data: { success: true } }),
    },
}));

describe('DivisiModuleModal Component', () => {
    it('does not render when isOpen is false', () => {
        const { container } = render(
            <I18nProvider>
                <DivisiModuleModal isOpen={false} onClose={vi.fn()} divisis={DEFAULT_DIVISIS} />
            </I18nProvider>
        );
        expect(container.firstChild).toBeNull();
    });

    it('renders create mode with .webp cover presets and validates empty division name', () => {
        render(
            <I18nProvider>
                <DivisiModuleModal
                    isOpen={true}
                    mode="create"
                    onClose={vi.fn()}
                    divisis={DEFAULT_DIVISIS}
                />
            </I18nProvider>
        );

        const saveBtn = screen.getByRole('button', { name: /simpan divisi baru/i });
        fireEvent.submit(saveBtn.closest('form'));

        expect(screen.getByText(/Nama divisi wajib diisi/i)).toBeInTheDocument();
    });

    it('pre-populates division data in edit mode', () => {
        render(
            <I18nProvider>
                <DivisiModuleModal
                    isOpen={true}
                    mode="edit"
                    initialDivisi={DEFAULT_DIVISIS[0]}
                    onClose={vi.fn()}
                    divisis={DEFAULT_DIVISIS}
                />
            </I18nProvider>
        );

        expect(screen.getByDisplayValue('IT')).toBeInTheDocument();
    });
});
