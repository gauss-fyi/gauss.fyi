import { expect, test } from 'vite-plus/test';
import { tPercentiles } from '../resources/js/lib/tPercentiles';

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
