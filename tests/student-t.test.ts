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

test('trial sizes default to 20 and use even numbers independently of the sampling steps', () => {
    expect(parseStudentState(undefined, true)).toMatchObject({ patients: 20, n: 5 });
    expect(parseStudentState({ trials: 100, n: 5 }, true)).toMatchObject({ patients: 6, n: 5 });
    expect(parseStudentState({ patients: 29, n: 3 }, true)).toMatchObject({ patients: 30, n: 3 });
});

test('shared trials keep their parameters and old links still open sampling error', () => {
    const state = { ...studentDefaults, trials: 101, trialSd: 15 };
    expect(parseStudentState({ ...state, reduction: 8 }, true)).toEqual(state);
    expect(parseStudentState({ step: 0 }, true).step).toBe(1);
    expect(parseStudentState(undefined, true).step).toBe(0);
});

test('shared trials can reach one million and stop there', () => {
    expect(parseStudentState({ trials: 999_999 }, true).trials).toBe(999_999);
    expect(parseStudentState({ trials: 1_000_001 }, true).trials).toBe(1_000_000);
});

test('under the null both tails count as false positives on matched trials', () => {
    // At n=4 the standard error is 5. The normal interval excludes zero at ±12, the t interval does not.
    const rows = Float64Array.of(-1.2, 1, 0, 1, 1.2, 1);
    const normalAndT = [1.96, 3.182];
    const underNull = compareTrials(rows, 3, 4, 10, normalAndT);
    expect(underNull.methods.map((m) => m.errors)).toEqual([2, 0]);
    expect(underNull.methods[0].intervals.map((row) => row.rejects)).toEqual([true, false, true]);
    expect(underNull.methods[1].intervals.map((row) => row.rejects)).toEqual([false, false, false]);
});

test('error counts include older trials and touching zero does not reject', () => {
    const rows = new Float64Array(200).fill(1);
    const { methods } = compareTrials(rows, 100, 4, 10, [1.96, 2]);
    expect(methods.map((m) => m.errors)).toEqual([100, 0]);
    expect(methods[0].intervals[0].number).toBe(93);
});

test('the piles keep all trials on the same axis and group misses in both tails', () => {
    const rows = Float64Array.of(-10, 1, -1.2, 1, 0, 1, 1.2, 1, 10, 1);
    const { span, totals, methods } = compareTrials(rows, 5, 4, 10, [1.96, 3.182]);
    expect(span).toBe(compareTrials(rows, 1, 4, 10, [1.96, 3.182]).span);
    expect(totals[0]).toBe(1);
    expect(totals.at(-1)).toBe(1);
    expect(totals.reduce((a, b) => a + b)).toBe(5);
    expect(methods.map((m) => m.misses.reduce((a, b) => a + b))).toEqual([4, 2]);
});
