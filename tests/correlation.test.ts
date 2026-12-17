import { expect, test } from 'vite-plus/test';
import {
    correlationState,
    correlationStats,
    curved,
    patterns,
    scattered,
    serializeCorrelation,
} from '../resources/js/lib/correlation';
import { measurement } from '../resources/js/lib/units';

test('rearranging the same values can give a U-shape or scatter with exactly zero correlation', () => {
    expect(scattered).not.toEqual(curved);
    for (const axis of ['x', 'y'] as const) {
        expect(scattered.map((p) => p[axis]).sort((a, b) => a - b)).toEqual(
            curved.map((p) => p[axis]).sort((a, b) => a - b),
        );
    }
    for (const pairs of [scattered, curved]) expect(correlationStats(pairs).r).toBe(0);
});

test('changing weight units scales covariance but preserves the coefficient and its limits', () => {
    const pounds = measurement('us', 'kg');
    for (const { pairs } of patterns) {
        const kg = correlationStats(pairs);
        const lb = correlationStats(pairs.map(({ x, y }) => ({ x: pounds.value(x), y })));
        expect(lb.covariance).toBeCloseTo(pounds.value(kg.covariance), 12);
        expect(lb.r).toBeCloseTo(kg.r!, 12);
    }
    const [positive, negative, zero, down, up] = patterns.map(({ pairs }) => correlationStats(pairs).r);
    expect(positive).toBeGreaterThan(0);
    expect(positive).toBeLessThan(1);
    expect(negative).toBeCloseTo(-positive!);
    expect([zero, down, up]).toEqual([0, -1, 1]);
});

test('constant values make r undefined even after unit conversion', () => {
    for (const axis of ['x', 'y']) {
        expect(correlationStats(curved.map((p) => ({ ...p, [axis]: 3.1 }))).r).toBeNull();
    }
});

test('sharing restores the step, moved points and zero-correlation choice', () => {
    const state = { step: 2, curved: false, pairs: curved.map((p, i) => (i ? p : { x: 3.1, y: 18.5 })) };
    expect(correlationState(serializeCorrelation(state))).toEqual(state);
    expect(correlationState({ step: 9, points: [0, 1] })).toEqual(correlationState(null));
});
