import { expect, test } from 'vite-plus/test';
import {
    areaFactor,
    bellHeight,
    decimal,
    defaults,
    formulaCurve,
    logLikelihood,
    normalState,
    sdFromPeak,
    normalExponent,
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
    expect(normalState({ sd: 0, step: 10, upper: -3, lower: 8, x: '2', z: 12 })).toMatchObject({
        sd: 0.1,
        step: 6,
        lower: -3,
        upper: defaults.xMax,
        x: 1,
        z: 6,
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

test('old shared plots keep z and ignore the retired operation selector', () => {
    const saved = normalState({ operation: 0, z: -4 });
    expect(saved.z).toBe(-4);
    expect(saved).not.toHaveProperty('operation');
    expect(normalExponent(saved.z)).toBe(-8);
});

test('the two plots keep independent points in their own ranges', () => {
    const saved = normalState({ step: 3, z: -6, bellZ: 3.87 });
    expect(saved.bellZ).toBe(3.9);
    expect(updateNormalState(saved, { bellZ: 6 })).toMatchObject({ z: -6, bellZ: 4 });
    expect(updateNormalState(saved, { z: 5 })).toMatchObject({ z: 5, bellZ: 3.9 });
    expect(normalState({ step: 3, z: 5 }).bellZ).toBe(1);
});

test('the exponent and the resulting bell curve are symmetric', () => {
    for (const z of [-6, 6]) expect(normalExponent(z)).toBe(-18);
    for (const z of [-2, 2]) expect(normalExponent(z)).toBe(-2);
    expect(bellHeight(0)).toBe(1);
    for (const z of [-4, 4]) expect(decimal(bellHeight(z))).toBe('0.0003');
    expect(decimal(Math.exp(normalExponent(8)))).toBe('1.266e-14');
});

test('only the full divisor keeps the area at one as the curve widens', () => {
    for (const sd of [0.5, 1, 2]) {
        expect(areaFactor(sd, 0)).toBeCloseTo(sd * 2.506628);
        expect(areaFactor(sd, 1)).toBe(sd);
        expect(areaFactor(sd, 2)).toBe(1);
    }
});

test('exponentiating the sum of log heights recovers the displayed product at every trial mean', () => {
    for (let i = -20; i <= 60; i++) {
        const mean = i / 20;
        const heights = Float64Array.from([0, 1, 2], (x) => bellHeight(x - mean) / Math.sqrt(2 * Math.PI));
        const product = heights.reduce((p, value) => p * value, 1);
        const recovered = Math.exp(logLikelihood(heights));
        expect(recovered).toBeCloseTo(product, 14);
        expect(decimal(recovered)).toBe(decimal(product));
    }
});

test('the selected standard deviation applies to each remaining part of the formula', () => {
    expect(normalState({ step: 5 }).formulaSd).toBe(1.5);
    for (const formulaSd of [0.1, 1.5, 2]) {
        const state = updateNormalState(defaults, { step: 5, formulaSd });
        expect(formulaCurve(state)).toEqual({ mean: 1, sd: formulaSd, factor: 1 });
        expect(formulaCurve({ ...state, omit: 1 })).toEqual({ mean: 0, sd: formulaSd, factor: 1 });
        expect(formulaCurve({ ...state, omit: 2 })).toEqual({ mean: 1, sd: 1, factor: 1 / formulaSd });
        expect(formulaCurve({ ...state, omit: 3 }).factor).toBeCloseTo(formulaSd * Math.sqrt(2 * Math.PI));
    }
});
