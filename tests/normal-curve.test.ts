import { expect, test } from 'vite-plus/test';
import {
    areaFactor,
    decimal,
    defaults,
    normalState,
    sdFromPeak,
    shapeAt,
    updateNormalState,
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
        upper: defaults.xMax,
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

test('fit covers the displayed curves and keeps manual limits until a parameter or graph changes', () => {
    expect(normalState(null)).toMatchObject({ xMin: -4, xMax: 4 });
    const wide = updateNormalState(defaults, { mean: 3, sd: 2 });
    expect(wide).toMatchObject({ xMin: -5, xMax: 11 });
    const narrow = updateNormalState(wide, { sd: 0.1 });
    expect(narrow).toMatchObject({ xMin: -4, xMax: 4 });
    const height = updateNormalState(narrow, { step: 1 });
    expect(height).toMatchObject({ xMin: 2.6, xMax: 3.4 });
    const manual = updateNormalState(height, { xMin: 1.6 });
    expect(updateNormalState(manual, { x: 2, lower: 2.5 })).toMatchObject({ xMin: 1.6, xMax: 3.4 });
    expect(updateNormalState(manual, { mean: -1 })).toMatchObject({ xMin: -1.4, xMax: -0.6 });
    expect(updateNormalState(manual, { step: 0 })).toMatchObject({ xMin: -4, xMax: 4 });
});

test('vertical drags can reach the entire range of standard deviations', () => {
    for (const sd of [0.1, 0.2, 0.5, 1, 2]) expect(sdFromPeak(1 / (1 + sd))).toBe(sd);
    expect(sdFromPeak(1.2)).toBe(0.1);
    expect(sdFromPeak(-0.1)).toBe(2);
});

test('the first plot opens on the exponent and shared plots keep the selected operation', () => {
    expect(shapeAt(2, normalState(null).operation)).toBe(-2);
    expect(normalState({ operation: 0, z: -4 })).toMatchObject({ operation: 0, z: -4 });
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
