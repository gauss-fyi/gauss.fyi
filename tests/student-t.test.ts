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

test('the school trial opens empty and an empty shared trial stays empty', () => {
    expect(parseStudentState(undefined, true).trials).toBe(0);
    expect(parseStudentState({ trials: 0, step: 0 }, true)).toMatchObject({ trials: 0, step: 0 });
});

test('trial sizes default to 10 and use even numbers independently of the sampling steps', () => {
    expect(parseStudentState(undefined, true)).toMatchObject({ students: 10, n: 5, trialSd: 4 });
    expect(parseStudentState({ trials: 100, n: 5 }, true)).toMatchObject({ students: 6, n: 5 });
    expect(parseStudentState({ patients: 29, n: 3 }, true)).toMatchObject({ students: 30, n: 3 });
});

test('shared trials keep their parameters and old links still open sampling error', () => {
    const state = { ...studentDefaults, trials: 101, trialSd: 3.5 };
    expect(parseStudentState({ ...state, reduction: 8 }, true)).toEqual(state);
    expect(parseStudentState({ students: 2, trialSd: 10 }, true)).toMatchObject({ students: 4, trialSd: 5 });
    expect(parseStudentState({ step: 0 }, true).step).toBe(1);
    expect(parseStudentState(undefined, true).step).toBe(0);
});

test('shared trials can reach one million and stop there', () => {
    expect(parseStudentState({ trials: 999_999 }, true).trials).toBe(999_999);
    expect(parseStudentState({ trials: 1_000_001 }, true).trials).toBe(1_000_000);
});

test('two equal groups use the pooled standard error and the new score minus the existing score', () => {
    // Five per group, SD 4. Standardized group variances of 0.5 and 2 give a pooled variance of 20 points².
    const groups = Float64Array.of(1, 0.5, -0.5, 2, -0.5, 2, 1, 0.5);
    const { methods } = compareTrials(groups, 2, 10, 4, [1.96, 2.306]);
    expect(methods.map((m) => m.errors)).toEqual([2, 0]);
    const [first, second] = methods[0].intervals;
    expect(first).toMatchObject({ newMean: 89, existingMean: 83, mean: 6, rejects: true });
    expect(first.half).toBeCloseTo(1.96 * Math.sqrt(8));
    expect(first.statistic).toBeCloseTo(6 / Math.sqrt(8));
    expect(second.mean).toBe(-6);
    expect(second.statistic).toBe(-first.statistic);
    expect(methods[1].intervals[0].half).toBeCloseTo(2.306 * Math.sqrt(8));
});

test('changing the common SD scales both the difference and its standard error', () => {
    const groups = Float64Array.of(1, 1, -0.5, 1);
    const trial = (sd: number) => compareTrials(groups, 1, 10, sd, [1.96]).methods[0].intervals[0];
    expect(trial(4).mean).toBe(2 * trial(2).mean);
    expect(trial(4).half).toBe(2 * trial(2).half);
    expect(trial(4).statistic).toBe(trial(2).statistic);
});

test('false positives include both tails and exclude values exactly on either cutoff', () => {
    for (const cutoff of [1.95996398454, 2.306004, 4.30265]) {
        const values = [0, cutoff - 1e-12, cutoff, cutoff + 1e-12, 50];
        // Two students in each group and equal unit variances give a unit SE.
        const rows = Float64Array.from(values.flatMap((v) => [v, 1, 0, 1, -v, 1, 0, 1]));
        const { methods } = compareTrials(rows, 10, 4, 1, [cutoff]);
        expect(methods[0].errors).toBe(4);
        expect(methods[0].intervals[0].number).toBe(7);
    }
});

test('streaming counts each trial once and resets without retaining old errors', () => {
    const rows = Float64Array.from([1, -5, -2, 0.5, 6].flatMap((v) => [v, 1, 0, 1]));
    const compare = (count: number, previous?: ReturnType<typeof compareTrials>) =>
        compareTrials(rows, count, 4, 1, [1.96, 4.303], previous);
    const first = compare(2);
    const merged = compare(5, first);
    expect(first.methods.map((m) => m.errors)).toEqual([1, 1]);
    expect(merged).toEqual(compare(5));
    expect(merged.methods.map((m) => m.errors)).toEqual([3, 2]);
    expect(compare(5, merged)).toEqual(merged);
    expect(compare(1, merged)).toEqual(compare(1));
});
