import { expect, test } from 'vite-plus/test';
import { MAX_SAMPLES, parseStudentState, studentDefaults, summarizeSamples } from '../resources/js/lib/studentT';

test('shared comparisons retain their point, degrees of freedom and selected step', () => {
    const saved = { ...studentDefaults, step: 6, df: 200, x: -1.25, location: -2, normalized: 1 };
    expect(parseStudentState(saved, false)).toEqual(saved);
    expect(parseStudentState({ step: 6, n: 1, count: 1e8, df: 0, seed: NaN }, true)).toMatchObject({
        step: 4,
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
