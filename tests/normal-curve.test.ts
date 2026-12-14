import { expect, test } from 'vite-plus/test';
import {
    areaFactor,
    decimal,
    defaults,
    normalState,
    sdFromPeak,
    shapeAt,
    zoomLimits,
} from '../resources/js/lib/normalCurve';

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
        sd: 0.1,
        step: 6,
        lower: -3,
        upper: 6,
        x: 1,
        operation: 2,
    });
});

test('narrow and wide x limits restore the visible point and interval', () => {
    const narrow = normalState({ mean: 3, sd: 0.1, xMin: 2.6, xMax: 3.4 });
    expect(narrow).toMatchObject({ x: 3, lower: 2.9, upper: 3.1, candidate: 3 });
    expect(normalState(narrow)).toEqual(narrow);
    const wide = { mean: -3, sd: 0.1, xMin: -12, xMax: 10, x: 8, lower: -10, upper: 7 };
    expect(normalState(wide)).toMatchObject(wide);
    expect(normalState({ mean: -3, xMin: 2, xMax: -2 })).toMatchObject({ xMin: -3.1, xMax: -2 });
});

test('zoom preserves the peak position within asymmetric limits until it reaches an axis boundary', () => {
    const state = { ...defaults, mean: 1, xMin: -3, xMax: 7 };
    const closer = zoomLimits(state, 'in');
    expect(closer).toEqual({ xMin: -1, xMax: 4 });
    expect(zoomLimits({ ...state, ...closer }, 'out')).toEqual({ xMin: -3, xMax: 7 });
    expect(zoomLimits(state, 'out')).toEqual({ xMin: -7, xMax: 12 });
    expect(zoomLimits({ ...state, xMin: 0.9, xMax: 1.1 }, 'in')).toEqual({ xMin: 0.9, xMax: 1.1 });
});

test('vertical drags can reach the entire range of standard deviations', () => {
    for (const sd of [0.1, 0.2, 0.5, 1, 2]) expect(sdFromPeak(1 / (1 + sd))).toBe(sd);
    expect(sdFromPeak(1.2)).toBe(0.1);
    expect(sdFromPeak(-0.1)).toBe(2);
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
