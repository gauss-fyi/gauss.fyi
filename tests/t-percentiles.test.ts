import { expect, test } from 'vite-plus/test';
import { ratioDensity, sampleProducts, tPercentiles } from '../resources/js/lib/tPercentiles';

test('the two-sided line separates the largest absolute products, including both signs', () => {
    const scores = Float64Array.from([-10, 2.12, -2.13, 0.1, 0.5, -0.2, 1, -1, 0, 3]);
    const results = tPercentiles(scores, [0.2, 0.1]);
    expect(results['two-sided'][0.2].cutoff).toBeCloseTo((2.13 + 3) / 2);
    expect(results['two-sided'][0.1].cutoff).toBe(6.5);
    expect(results.less[0.1].cutoff).toBeCloseTo((-10 - 2.13) / 2);
    expect(results.greater[0.1].cutoff).toBeCloseTo((2.12 + 3) / 2);
    for (const side of Object.values(results)) {
        for (const { bins, offScale } of Object.values(side)) {
            expect(bins.reduce((a, b) => a + b) + offScale).toBe(scores.length);
        }
    }
});

test('the percentile uses unrounded products even when its neighbors share a bar', () => {
    const scores = Float64Array.from({ length: 100 }, (_, i) => (i % 2 ? -1 : 1) * (2 + i / 1000));
    const result = tPercentiles(scores, [0.05])['two-sided'][0.05];
    expect(result.cutoff).toBeCloseTo(2.0945, 10);
    expect(result.outside).toBe(5);
    expect(result.start).toBe(0);
    expect(result.bins[41]).toBe(50);
});

test('the table, ratio and signed product histograms and critical value use the same pairs', () => {
    const pairs = Float64Array.of(-2, 0.5, 2, 2, -1, 1, 1, 0.8, 3, 0.5);
    const result = sampleProducts({ normal_t_components: () => pairs }, 5, 42, [0.2], 5);
    expect(result.components).toEqual(pairs);
    // Ratios 2, 0.5, 1, 1.25, 2 yield signed products −4, 1, −1, 1.25, 6.
    expect(result.ratios.bins[40]).toBe(2);
    expect(result.products.bins[0]).toBe(1);
    expect(result.products.bins[30]).toBe(1);
    expect(result.products.offScale).toBe(1);
    expect(result.histograms['two-sided'][0.2].cutoff).toBe(5);
});

test('the theoretical σ/s density transforms the chi-square scale including the Jacobian', () => {
    // For df = 2, P(σ/s ≤ r) = exp(−1/r²).
    const stats = {
        chi_square_pdf_grid: (_df: number, xs: ArrayLike<number>) => Float64Array.from(xs, (q) => Math.exp(-q / 2) / 2),
    };
    const values = ratioDensity(stats, 2, [0, 0.5, 1, 2]);
    expect(values[0]).toBe(0);
    expect(values[1]).toBeCloseTo(16 * Math.exp(-4), 12);
    expect(values[2]).toBeCloseTo(2 * Math.exp(-1), 12);
    expect(values[3]).toBeCloseTo(0.25 * Math.exp(-0.25), 12);
});
