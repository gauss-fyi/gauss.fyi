import { expect, test } from 'vite-plus/test';
import {
    compareTrials,
    MAX_SAMPLES,
    parseStudentState,
    studentDefaults,
    summarizeSamples,
} from '../resources/js/lib/studentT';

test('shared comparisons retain their point, degrees of freedom and selected step', () => {
    const saved = { ...studentDefaults, step: 6, df: 200, x: -1.25, location: -2, normalized: 1 };
    expect(parseStudentState(saved, false)).toEqual(saved);
    expect(parseStudentState({ step: 6, n: 1, count: 1e8, df: 0, seed: NaN }, true)).toMatchObject({
        step: 5,
        n: 2,
        count: MAX_SAMPLES,
        df: 1,
        seed: studentDefaults.seed,
    });
});

test('the same sample means give different scores and coverage when we estimate the SD', () => {
    const rows = Float64Array.of(0.6, 0.25, 1, 4, 10, 1);
    const summary = summarizeSamples(rows, 2, 4, 1.96, 3.182);
    expect([...summary.z]).toEqual([1.2, 2]);
    expect([...summary.t]).toEqual([2.4, 1]);
    expect(summary).toMatchObject({ average: 2.125, absolute: 1.875, known: 1, plugIn: 1, corrected: 2 });
});

test('shared trials keep their parameters and old links still open sampling error', () => {
    const state = { ...studentDefaults, trials: 101, reduction: 8, trialSd: 15 };
    expect(parseStudentState(state, true)).toEqual(state);
    expect(parseStudentState({ step: 0 }, true).step).toBe(1);
    expect(parseStudentState(undefined, true).step).toBe(0);
});

test('changing the true effect switches which decisions are errors on matched trials', () => {
    // At n=4 the standard error is 5. The normal interval excludes zero at ±12, the t interval does not.
    const rows = Float64Array.of(-1.2, 1, 0, 1, 1.2, 1);
    const normalAndT = [1.96, 3.182];
    const underNull = compareTrials(rows, 3, 4, 0, 10, normalAndT);
    expect(underNull.methods.map((m) => m.errors)).toEqual([2, 0]);
    const real = compareTrials(rows, 3, 4, 12, 10, normalAndT);
    expect(real.methods.map((m) => m.errors)).toEqual([1, 2]);
    expect(real.methods[0].intervals[1]).toMatchObject({ mean: 12, half: 9.8, rejects: true, error: false });
    expect(real.methods[1].intervals[1]).toMatchObject({ mean: 12, rejects: false, error: true });
});

test('error counts include older trials and touching zero does not reject', () => {
    const rows = new Float64Array(200).fill(1);
    const { methods } = compareTrials(rows, 100, 4, 0, 10, [1.96, 2]);
    expect(methods.map((m) => m.errors)).toEqual([100, 0]);
    expect(methods[0].intervals[0].number).toBe(85);
});
