/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, test } from 'vite-plus/test';
import * as stats from '../resources/js/wasm/stats_wasm.js';
import { areaState, initialArea, percentages, selectedArea } from '../resources/js/lib/normalArea';

stats.initSync({ module: readFileSync('resources/js/wasm/stats_wasm_bg.wasm') });

test('central percentages stay centered on the chosen mean at any scale', () => {
    for (const middle of percentages) {
        for (const [mean, sd] of [
            [0, 1],
            [2, 0.1],
            [-3, 2],
        ]) {
            const { lower, upper, result } = selectedArea(stats, { ...initialArea, mean, sd, middle });
            expect((upper + lower) / 2).toBeCloseTo(mean, 8);
            expect(result).toBe(middle.toFixed(2) + '%');
        }
    }
    expect(selectedArea(stats, { ...initialArea, middle: 95 }).upper).toBeCloseTo(1.959964, 5);
});

test('fixed ranges and a hand-drawn area use the actual endpoints', () => {
    for (const [i, label] of ['68.27%', '95.45%', '99.73%'].entries()) {
        expect(selectedArea(stats, { ...initialArea, lower: -(i + 1), upper: i + 1 }).result).toBe(label);
    }
    expect(selectedArea(stats, { ...initialArea, mean: 1 }).result).toBe('47.72%');
    expect(selectedArea(stats, { ...initialArea, lower: 0, upper: 0 }).result).toBe('0%');
    expect(selectedArea(stats, { ...initialArea, lower: 0, upper: 1.5 }).result).toBe('43.32%');
});

test('a shared selection preserves a precise endpoint and restores invalid controls safely', () => {
    const saved = { ...initialArea, lower: -1.959964, upper: 2.75 };
    expect(areaState(saved)).toEqual(saved);
    expect(areaState({ sd: -1, middle: 100, lower: 3, upper: -3 })).toMatchObject({
        sd: 0.1,
        middle: 0,
        lower: -3,
        upper: 3,
    });
});
