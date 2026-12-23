import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BackButton from '../components/ui/BackButton';
import {
    Skeleton,
    SkeletonImage,
    DashboardSkeleton,
    TableSkeleton,
} from '../components/ui/Skeleton';

describe('BackButton component', () => {
    it('renders a button and fires onClick handler', () => {
        const onClick = vi.fn();
        render(<BackButton onClick={onClick}>Kembali</BackButton>);

        const btn = screen.getByRole('button', { name: /kembali/i });
        expect(btn).toBeInTheDocument();
        fireEvent.click(btn);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('renders a router Link when `to` prop is provided', () => {
        render(
            <MemoryRouter>
                <BackButton to="/super_admin/it/projek">Kembali ke Projek</BackButton>
            </MemoryRouter>
        );

        const link = screen.getByRole('link', { name: /kembali ke projek/i });
        expect(link).toHaveAttribute('href', '/super_admin/it/projek');
    });
});

describe('Skeleton components', () => {
    it('renders base Skeleton with shimmer class', () => {
        const { container } = render(<Skeleton className="h-8 w-32" />);
        const el = container.firstChild;
        expect(el).toHaveClass('skeleton-shimmer');
        expect(el).toHaveAttribute('aria-hidden', 'true');
    });

    it('renders SkeletonImage with lazy loading and fades in onLoad', () => {
        render(<SkeletonImage src="/images/IT Card.webp" alt="Divisi IT" />);
        const img = screen.getByAltText('Divisi IT');
        expect(img).toHaveAttribute('loading', 'lazy');
        expect(img).toHaveClass('opacity-0');

        fireEvent.load(img);
        expect(img).toHaveClass('opacity-100');
    });

    it('renders DashboardSkeleton and TableSkeleton cleanly', () => {
        const { container: dash } = render(<DashboardSkeleton />);
        expect(dash.querySelectorAll('.skeleton-shimmer').length).toBeGreaterThan(5);

        const { container: tbl } = render(<TableSkeleton rows={4} cols={3} />);
        expect(tbl.querySelectorAll('.skeleton-shimmer').length).toBeGreaterThan(10);
    });
});
