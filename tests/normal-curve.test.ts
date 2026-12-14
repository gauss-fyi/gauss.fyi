import { expect, test } from 'vite-plus/test';
import { areaFactor, decimal, defaults, normalState, shapeAt } from '../resources/js/lib/normalCurve';

test('a shared point keeps the curve, interval and current likelihood comparison', () => {
    const state = {
        ...defaults,
        step: 6,
        mean: -0.2,
        sd: 1.9,
        x: 1.15,
        lower: -2.55,
        upper: 2,
        candidate: 0.5,
        trial: 1.25,
    };
    expect(normalState(JSON.parse(JSON.stringify(state)))).toEqual(state);
});

test('invalid shared settings cannot yield a zero width, reversed interval or unknown step', () => {
    expect(normalState({ sd: 0, step: 10, upper: -3, lower: 8, x: '2', operation: 1.8 })).toMatchObject({
        sd: 0.5,
        step: 6,
        lower: -3,
        upper: 6,
        x: 1,
        operation: 2,
    });
});

test('building the exponential preserves symmetry and positive tail heights', () => {
    for (const z of [2, -2]) {
        expect([0, 1, 2, 3].map((op) => shapeAt(z, op))).toEqual([4, -4, -2, Math.exp(-2)]);
    }
    expect(decimal(shapeAt(8, 3))).toBe('1.266e-14');
});

test('only the full divisor keeps the area at one as the curve widens', () => {
    for (const sd of [0.5, 1, 2]) {
        expect(areaFactor(sd, 0)).toBeCloseTo(sd * 2.506628);
        expect(areaFactor(sd, 1)).toBe(sd);
        expect(areaFactor(sd, 2)).toBe(1);
    }
});
