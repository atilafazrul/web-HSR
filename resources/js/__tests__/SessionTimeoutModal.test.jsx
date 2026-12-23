import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SessionTimeoutModal from '../components/SessionTimeoutModal.jsx';
import { I18nProvider } from '../i18n/index.jsx';

describe('SessionTimeoutModal Component', () => {
    it('returns null when closed', () => {
        const { container } = render(
            <I18nProvider>
                <SessionTimeoutModal isOpen={false} onLoginRedirect={vi.fn()} />
            </I18nProvider>
        );
        expect(container.firstChild).toBeNull();
    });

    it('renders modal content and triggers redirect callback when clicked', () => {
        const onRedirect = vi.fn();
        render(
            <I18nProvider>
                <SessionTimeoutModal isOpen={true} onLoginRedirect={onRedirect} />
            </I18nProvider>
        );

        const btn = screen.getByRole('button');
        expect(btn).toBeInTheDocument();
        fireEvent.click(btn);
        expect(onRedirect).toHaveBeenCalledTimes(1);
    });
});
