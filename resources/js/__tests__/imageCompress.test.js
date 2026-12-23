import { describe, it, expect } from 'vitest';
import { compressImage } from '../utils/imageCompress';

describe('compressImage helper', () => {
    it('returns non-image files (e.g. PDF) unchanged', async () => {
        const pdf = new File(['%PDF-1.4'], 'surat.pdf', { type: 'application/pdf' });
        const result = await compressImage(pdf);
        expect(result).toBe(pdf);
    });

    it('returns SVG and GIF files unchanged', async () => {
        const svg = new File(['<svg></svg>'], 'logo.svg', { type: 'image/svg+xml' });
        const gif = new File(['GIF89a'], 'anim.gif', { type: 'image/gif' });

        expect(await compressImage(svg)).toBe(svg);
        expect(await compressImage(gif)).toBe(gif);
    });

    it('handles null or undefined safely', async () => {
        expect(await compressImage(null)).toBeNull();
        expect(await compressImage(undefined)).toBeUndefined();
    });
});
