import { expect, test } from 'vite-plus/test';
import { ratioGrid, type RatioBin } from '../resources/js/lib/tRatioGrid';

// Triples of bin index, count and sum of unrounded ratios.
const data = Float64Array.from([
    500, 1, 0.50013, 900, 1, 0.90031, 905, 1, 0.90599, 918, 2, 1.8363, 1020, 1, 1.0204, 1740, 1, 1.7401, 12000, 1,
    12.0008,
]);

test('each contribution is the mean ratio in the bin times its share of all samples', () => {
    const grid = ratioGrid(data);
    const row = grid.rows.find((row) => row.lo === 900)!;
    expect(row.count).toBe(4);
    expect(row.weight).toBe(0.5);
    expect(row.mean).toBeCloseTo((0.90031 + 0.90599 + 1.8363) / 4, 12);
    expect(row.weightedRatio).toBeCloseTo(row.mean * row.weight, 12);
    expect(grid.total.weightedRatio).toBeCloseTo(
        (0.50013 + 0.90031 + 0.90599 + 1.8363 + 1.0204 + 1.7401 + 12.0008) / 8,
        12,
    );
});

test('all subdivisions add back up to their parent, down to width 0.001', () => {
    const grid = ratioGrid(data);
    function check(parent: RatioBin, rows: RatioBin[]) {
        expect(rows.reduce((s, row) => s + row.count, 0)).toBe(parent.count);
        expect(rows.reduce((s, row) => s + row.weightedRatio, 0)).toBeCloseTo(parent.weightedRatio, 12);
        for (const row of rows) {
            const children = grid.children(row);
            if (children.length) check(row, children);
            else expect(row.hi - row.lo).toBe(1);
        }
    }
    check(grid.total, grid.rows);
});
