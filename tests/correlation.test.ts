import { expect, test } from 'vite-plus/test';
import {
    correlationState,
    directionDraw,
    correlationStats,
    curved,
    patterns,
    pairsAtCorrelation,
    pairsAroundLine,
    scattered,
    serializeCorrelation,
} from '../resources/js/lib/correlation';
import { seeded } from '../resources/js/lib/spread';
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

test('the strength slider matches the actual coefficient without moving weights or clipping sleep times', () => {
    const moved = [...patterns[0].pairs];
    moved[1] = { x: 7.5, y: 9 };
    moved[2] = { x: 7.4, y: 21 };
    const inputs = [
        ...patterns.map((p) => p.pairs),
        moved,
        pairsAroundLine({ x: 6.123, y: 9.2 }, { x: 3.5, y: 20.8 }, seeded(12)),
    ];
    for (const pairs of inputs) {
        for (const target of [-1, -0.98, -0.55, 0, 0.23, 0.91, 1]) {
            const state = { step: 1, curved: true, pairs, target };
            const adjusted = pairsAtCorrelation(state);
            expect(correlationStats(adjusted).r).toBeCloseTo(target, 10);
            expect(adjusted.map((p) => p.x)).toEqual(pairs.map((p) => p.x));
            expect(adjusted.every((p) => p.y >= 9 && p.y <= 21)).toBe(true);
            expect(pairsAtCorrelation(correlationState(serializeCorrelation(state)))).toEqual(adjusted);
        }
    }
});

test('drawing the same line gives fresh scatter while keeping the fitted line through the clicks', () => {
    const random = seeded(15);
    const from = { x: 3, y: 12 };
    for (const to of [
        { x: 6, y: 20 },
        { x: 6, y: 10 },
        { x: 6, y: 12 },
        { x: 3.04, y: 19 },
    ]) {
        const pairs = pairsAroundLine(from, to, random);
        const { covariance, sdx, r } = correlationStats(pairs);
        expect(pairs).toHaveLength(9);
        expect(pairs).not.toEqual(pairsAroundLine(from, to, random));
        expect(pairs.every((p) => p.x >= 2.5 && p.x <= 7.5 && p.y >= 9 && p.y <= 21)).toBe(true);
        expect(Math.abs(r!)).toBeLessThan(1);
        const slope = covariance / sdx ** 2;
        expect(slope).toBeCloseTo((to.y - from.y) / (to.x - from.x), 9);
        expect(pairs.reduce((sum, p) => sum + p.y - slope * (p.x - from.x), 0) / pairs.length).toBeCloseTo(from.y, 9);
    }
});

test('each direction click redraws the points, with the requested sign and optional slider strength', () => {
    const random = seeded(55);
    for (const direction of [-1, 1]) {
        const first = directionDraw(direction, undefined, random);
        const second = directionDraw(direction, undefined, random);
        expect(first.pairs).not.toEqual(second.pairs);
        expect(Math.sign(correlationStats(first.pairs).r!)).toBe(direction);
        const custom = directionDraw(direction, 0.42, random);
        const points = pairsAtCorrelation({ step: 0, curved: true, ...custom });
        expect(correlationStats(points).r).toBeCloseTo(direction * 0.42, 12);
    }
});
