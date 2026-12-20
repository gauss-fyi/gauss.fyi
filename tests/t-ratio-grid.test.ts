import { expect, test } from 'vite-plus/test';
import { ratioGrid, type RatioBin } from '../resources/js/lib/tRatioGrid';

// Hand-enumerable grid, including a sparse upper tail and a partially occupied bin.
const z = [0, 900, 1400, 1900, 2100, 2500, 3000, 3100];
const r = [500, 900, 905, 918, 918, 1020, 1740, 12000];
const counts = Array<number>(3101).fill(0);
for (const i of z) counts[i]++;
const data = Float64Array.from([
    counts.length,
    ...counts,
    ...Array.from(new Set(r)).flatMap((i) => [i, r.filter((v) => v === i).length]),
]);

test('weighted rejection probabilities match enumerating every rectangle', () => {
    const grid = ratioGrid(data, 1.96, 2.093, true, 0.05);
    const values = z.flatMap((i) => r.map((j) => ((i + 0.5) * (j + 0.5)) / 1e6)).sort((a, b) => a - b);
    expect(grid.total.weightedRatio).toBeCloseTo(r.reduce((s, i) => s + i + 0.5, 0) / (1000 * r.length), 12);
    expect(grid.cutoffs[1]).toBeCloseTo(1.96 * grid.total.weightedRatio, 12);
    grid.cutoffs.forEach((cutoff, i) =>
        expect(grid.total.contributions[i]).toBeCloseTo(values.filter((v) => v > cutoff).length / values.length, 12),
    );
    expect(grid.simulated).toBeCloseTo(values[Math.ceil(values.length * 0.95) - 1], 7);
});

test('all subdivisions add back up to their parent, down to width 0.001', () => {
    const grid = ratioGrid(data, 1.96, 2.093, true, 0.05);
    function check(parent: RatioBin, rows: RatioBin[]) {
        expect(rows.reduce((s, row) => s + row.count, 0)).toBe(parent.count);
        expect(rows.reduce((s, row) => s + row.weightedRatio, 0)).toBeCloseTo(parent.weightedRatio, 12);
        parent.contributions.forEach((p, i) =>
            expect(rows.reduce((s, row) => s + row.contributions[i], 0)).toBeCloseTo(p, 12),
        );
        for (const row of rows) {
            const children = grid.children(row);
            if (children.length) check(row, children);
            else expect(row.hi - row.lo).toBe(1);
        }
    }
    check(grid.total, grid.rows);
});

test('left and right tests use the same weights and split the two-sided probability', () => {
    const both = ratioGrid(data, 1.96, 2.093, true, 0.1);
    for (const sign of [-1, 1]) {
        const one = ratioGrid(data, sign * 1.96, sign * 2.093, false, 0.05);
        expect(one.simulated).toBeCloseTo(sign * both.simulated, 8);
        expect(one.total.contributions).toEqual(both.total.contributions.map((v) => v / 2));
    }
    expect(ratioGrid(data, 0, 0, false, 0.5).simulated).toBe(0);
});
