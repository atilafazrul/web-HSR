import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Login from '../pages/Login.jsx';
import { I18nProvider } from '../i18n/index.jsx';

vi.mock('../api/axiosConfig', () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: { data: [] } }),
    },
}));

describe('Login Component', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('renders email and password inputs and calls login on submit', async () => {
        const mockLogin = vi.fn().mockResolvedValue({ success: true });
        render(
            <I18nProvider>
                <Login login={mockLogin} isLoading={false} />
            </I18nProvider>
        );

        const emailInput = screen.getByPlaceholderText(/email|nama@/i);
        const passwordInput = screen.getByPlaceholderText(/••••••••|kata sandi|password/i);
        const submitBtn = screen.getByRole('button', { name: /masuk|sign in|login/i });

        fireEvent.change(emailInput, { target: { value: 'admin@hsr.local' } });
        fireEvent.change(passwordInput, { target: { value: 'secret123' } });
        fireEvent.click(submitBtn);

        await waitFor(() => {
            expect(mockLogin).toHaveBeenCalledTimes(1);
        });
    });

    it('displays error message when login rejects with invalid credentials', async () => {
        const mockLogin = vi.fn().mockRejectedValue({
            response: {
                status: 422,
                data: {
                    message: 'Email atau password salah.',
                    errors: { email: ['Email atau password salah.'] },
                },
            },
        });

        render(
            <I18nProvider>
                <Login login={mockLogin} isLoading={false} />
            </I18nProvider>
        );

        fireEvent.change(screen.getByPlaceholderText(/email|nama@/i), {
            target: { value: 'salah@hsr.local' },
        });
        fireEvent.change(screen.getByPlaceholderText(/••••••••|kata sandi|password/i), {
            target: { value: 'wrong' },
        });
        fireEvent.click(screen.getByRole('button', { name: /masuk|sign in|login/i }));

        await waitFor(() => {
            expect(screen.getByText(/Email atau password salah/i)).toBeInTheDocument();
        });
    });
});
