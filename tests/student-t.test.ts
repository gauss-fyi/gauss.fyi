import { expect, test } from 'vite-plus/test';
import {
    compareTrials,
    simulatedCutoffs,
    CUTOFF_DRAWS,
    TAIL_AREAS,
    whiskerIntervals,
    trialAt,
    MAX_SAMPLES,
    parseStudentState,
    studentDefaults,
    summarizeSamples,
    villageRejections,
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

test('the village compares both cutoffs against each sample’s own estimated standard error', () => {
    // At n = 4 the scores are ±2.4, ±4 and 1. The known-SD scores are all within ±1.96.
    const rows = Float64Array.of(0.6, 0.25, -0.6, 0.25, 0.5, 0.0625, -0.5, 0.0625, 0.5, 1);
    const samples = summarizeSamples(rows, 5, 4, 1.96, 3.182);
    expect([...samples.t]).toEqual([2.4, -2.4, 4, -4, 1]);
    expect(samples).toMatchObject({ known: 5, plugIn: 1, corrected: 3 });
    expect(villageRejections(samples.t, 2, 1.96, 3.182)).toEqual([2, 0]);
    expect(villageRejections(samples.t, 5, 1.96, 3.182)).toEqual([4, 2]);
});

test('sampling starts and resets without drawing samples or reporting an average', () => {
    expect(studentDefaults.count).toBe(0);
    expect(parseStudentState({ step: 1, n: 50, count: 0, trials: 0 }, true)).toMatchObject({ n: 50, count: 0 });
    expect(summarizeSamples(new Float64Array(), 0, 50, 1.96, 2.01)).toMatchObject({ average: null, absolute: null });
});

test('the school trial opens empty and an empty shared trial stays empty', () => {
    expect(parseStudentState(undefined, true).trials).toBe(0);
    expect(parseStudentState({ trials: 0, step: 0 }, true)).toMatchObject({ trials: 0, step: 0 });
});

test('trial sizes default to 10 and use even numbers independently of the sampling steps', () => {
    expect(parseStudentState(undefined, true)).toMatchObject({ students: 10, n: 5 });
    expect(parseStudentState({ trials: 100, n: 5 }, true)).toMatchObject({ students: 6, n: 5 });
    expect(parseStudentState({ patients: 29, n: 3 }, true)).toMatchObject({ students: 30, n: 3 });
});

test('shared trials keep their parameters and old links still open sampling error', () => {
    const state = { ...studentDefaults, trials: 101 };
    expect(parseStudentState({ ...state, trialSd: 3.5, reduction: 8 }, true)).toEqual(state);
    expect(parseStudentState({ students: 2 }, true)).toMatchObject({ students: 4 });
    for (const students of [500, 1000, 10_000]) {
        expect(parseStudentState({ students, trials: 1 }, true)).toMatchObject({ students, trials: 1 });
    }
    expect(parseStudentState({ step: 0 }, true).step).toBe(1);
    expect(parseStudentState(undefined, true).step).toBe(0);
});

test('shared trials can reach one million and stop there', () => {
    expect(parseStudentState({ trials: 999_999 }, true).trials).toBe(999_999);
    expect(parseStudentState({ trials: 1_000_001 }, true).trials).toBe(1_000_000);
});

test('two equal groups use the pooled standard error and the new score minus the existing score', () => {
    // Five per group, SD 5. Standardized group variances of 0.5 and 2 give a pooled variance of 31.25 points².
    const groups = Float64Array.of(1, 0.5, -0.5, 2, -0.5, 2, 1, 0.5);
    const { methods } = compareTrials(groups, 2, 10, [1.96, 2.306]);
    expect(methods.map((m) => m.errors)).toEqual([2, 0]);
    // Only the negative difference suggests fewer minutes of symptoms on the drug.
    expect(methods.map((m) => m.belowZero)).toEqual([1, 0]);
    const first = trialAt(groups, 1, 10, methods);
    const second = trialAt(groups, 2, 10, methods);
    expect(first).toMatchObject({ newMean: 90, existingMean: 82.5, mean: 7.5 });
    expect(first.intervals[0].rejects).toBe(true);
    expect(first.intervals[0].half).toBeCloseTo(1.96 * Math.sqrt(12.5));
    expect(first.statistic).toBeCloseTo(7.5 / Math.sqrt(12.5));
    expect(second.mean).toBe(-7.5);
    expect(second.statistic).toBe(-first.statistic);
    expect(first.intervals[1].half).toBeCloseTo(2.306 * Math.sqrt(12.5));
});

test('false positives include both tails and exclude values exactly on either cutoff', () => {
    for (const cutoff of [1.95996398454, 2.306004, 4.30265]) {
        const values = [0, cutoff - 1e-12, cutoff, cutoff + 1e-12, 50];
        // Two students in each group and equal unit variances give a unit SE.
        const rows = Float64Array.from(values.flatMap((v) => [v, 1, 0, 1, -v, 1, 0, 1]));
        const { methods } = compareTrials(rows, 10, 4, [cutoff]);
        expect(methods[0].errors).toBe(4);
        expect(methods[0].belowZero).toBe(2);
        expect(trialAt(rows, 3, 4, methods).intervals[0].rejects).toBe(false);
        expect(trialAt(rows, 8, 4, methods).intervals[0].rejects).toBe(true);
    }
});

test('streaming counts each trial once and resets without retaining old errors', () => {
    const rows = Float64Array.from([1, -5, -2, 0.5, 6].flatMap((v) => [v, 1, 0, 1]));
    const compare = (count: number, previous?: ReturnType<typeof compareTrials>) =>
        compareTrials(rows, count, 4, [1.96, 4.303], previous);
    const first = compare(2);
    const merged = compare(5, first);
    expect(first.methods.map((m) => m.errors)).toEqual([1, 1]);
    expect(merged).toEqual(compare(5));
    expect(merged.methods.map((m) => m.errors)).toEqual([3, 2]);
    expect(merged.methods.map((m) => m.belowZero)).toEqual([2, 1]);
    expect(compare(5, merged)).toEqual(merged);
    expect(compare(1, merged)).toEqual(compare(1));
});

test('an earlier experiment shows the same scores and decisions after the stream grows', () => {
    const rows = Float64Array.from([0, 2.1, 1, -2, 0, 5, 6].flatMap((v) => [v, 1, 0, 1]));
    const { methods, span } = compareTrials(rows, 7, 4, [1.96, 4.303]);
    expect(span).toBeGreaterThanOrEqual(30 + 4.303 * 5);
    const earlier = trialAt(rows, 2, 4, methods);
    expect(earlier).toMatchObject({
        number: 2,
        newMean: 95.5,
        existingMean: 85,
        newSd: 5,
        existingSd: 5,
        mean: 10.5,
        standardError: 5,
        statistic: 2.1,
    });
    expect(earlier.intervals.map((interval) => interval.rejects)).toEqual([true, false]);
    expect(trialAt(rows, 1, 4, methods).mean).toBe(0);
    expect(trialAt(rows, 7, 4, methods).mean).toBe(30);
});

test('the draft opens with t-scores and its own three steps, leaving existing shared links unchanged', () => {
    expect(parseStudentState(undefined, true, true)).toMatchObject({ n: 20, statistic: 2, count: 0, villageDraws: 0 });
    expect(parseStudentState({ step: 1, statistic: 1, count: 100 }, true, true)).toMatchObject({
        step: 1,
        statistic: 1,
        count: 100,
    });
    expect(parseStudentState({ step: 5 }, true, true).step).toBe(2);
    expect(
        parseStudentState({ step: 2, n: 1000, count: 1_100_000, villageDraws: 1_100_000 }, true, true),
    ).toMatchObject({
        n: 1000,
        corrected: 0,
        count: 1_000_000,
        villageDraws: 1_000_000,
    });
    expect(parseStudentState({ step: 2, corrected: 0.37 }, true, true).corrected).toBe(0.37);
    expect(parseStudentState({ step: 2, n: 1000 }, true).n).toBe(100);
    expect(parseStudentState({ statistic: 2 }, true, true).statistic).toBe(2);
    expect(parseStudentState({ step: 1 }, true).step).toBe(2);
});

test('the sampling error walkthrough starts at 20 throughout and restores shared sample sizes', () => {
    expect(parseStudentState(undefined, true, true)).toMatchObject({ n: 20, df: 19, criticalN: 20 });
    expect(parseStudentState({ step: 2, n: 50 }, true, true).criticalN).toBe(50);
    expect(parseStudentState({ step: 2, n: 50, criticalN: 10 }, true, true)).toMatchObject({ n: 50, criticalN: 10 });
});

test('the village keeps its own draw count independent of other simulations and older saved batches', () => {
    expect(parseStudentState({ count: 10_000 }, true, true).villageDraws).toBe(0);
    expect(parseStudentState({ villageDraws: 3, count: 7 }, true, true)).toMatchObject({ villageDraws: 3, count: 7 });
});

test('the latest sample is scored against the same two cutoffs, including when only one statistic crosses', () => {
    const rows = Float64Array.of(0.98, 1, -0.8, 0.25, 1.1, 4);
    const first = summarizeSamples(rows, 1, 4, 1.96, 3.182);
    expect(first).toMatchObject({ known: 1, plugIn: 1 });
    const second = summarizeSamples(rows, 2, 4, 1.96, 3.182);
    expect(second).toMatchObject({ known: 2, plugIn: 1 });
    expect(second.z.at(-1)).toBe(-1.6);
    expect(second.t.at(-1)).toBe(-3.2);
    expect(summarizeSamples(rows, 3, 4, 1.96, 3.182)).toMatchObject({ known: 2, plugIn: 2 });
});

test('the same whisker lengths give the same center and estimated SE with either critical value', () => {
    // n=4, mean 8 cm, sample SD 0.8 cm, estimated SE 0.4 cm. The t-score is 2.5.
    const samples = summarizeSamples(Float64Array.of(1, 0.64), 1, 4, 1.96, 3.182);
    const normal = whiskerIntervals(samples, 4, 1.96)[0];
    const t = whiskerIntervals(samples, 4, 3.182)[0];
    expect(normal.center).toBe(8);
    expect(t.center).toBe(normal.center);
    expect(normal.half).toBeCloseTo(1.96 * 0.4);
    expect(t.half).toBeCloseTo(3.182 * 0.4);
    expect(normal.misses).toBe(true);
    expect(t.misses).toBe(false);
    expect(samples).toMatchObject({ known: 0, plugIn: 0, corrected: 1 });
});

test('the whisker chart streams recent samples while the error rate counts all draws', () => {
    const rows = Float64Array.from(Array.from({ length: 10 }, (_, i) => [i === 0 ? -3 : 0, 1]).flat());
    const samples = summarizeSamples(rows, 10, 5, 1.96, 2.776);
    const shown = whiskerIntervals(samples, 5, 1.96);
    expect(shown.map((v) => v.number)).toEqual([10, 9, 8, 7, 6, 5, 4, 3]);
    expect(shown.every((v) => !v.misses)).toBe(true);
    expect(samples.plugIn).toBe(9);
    expect(whiskerIntervals(summarizeSamples(rows, 0, 5, 1.96, 2.776), 5, 1.96)).toEqual([]);
});

test('filtering to disagreements keeps the same sample numbers and full error counts', () => {
    const rows = Float64Array.from([0, 1.96, -2, 2.7, 2.9].flatMap((t) => [t / 2, 1]));
    const summary = summarizeSamples(rows, 5, 4, 1.96, 2.7);
    const normal = whiskerIntervals(summary, 4, 1.96, [1.96, 2.7]);
    const student = whiskerIntervals(summary, 4, 2.7, [1.96, 2.7]);
    expect(normal.map((x) => x.number)).toEqual([4, 3]);
    expect(normal.map((x) => x.center)).toEqual(student.map((x) => x.center));
    expect(normal.every((x) => x.misses)).toBe(true);
    expect(student.every((x) => !x.misses)).toBe(true);
    expect(summary).toMatchObject({ plugIn: 2, corrected: 4 });
});

test('only the right tail counts as evidence that whiskers got longer', () => {
    // n=4. Include both cutoffs, an underestimate of the SD, and a negative extreme.
    const rows = Float64Array.of(0.98, 1, 0.6, 0.25, -2, 1, 1.5, 1, 2, 1);
    const summary = summarizeSamples(rows, 5, 4, 1.96, 3);
    expect(summary).toMatchObject({ known: 2, plugIn: 1, corrected: 3, zAbove: 2, tAboveNormal: 3, tAboveCritical: 1 });
});

test('the cutoff simulation starts at 5% and restores the chosen tail area and seed', () => {
    expect(parseStudentState(undefined, true, true)).toMatchObject({ tailArea: 0.05, side: 'two-sided' });
    expect(parseStudentState({ tailArea: 0.001, criticalSeed: 73, side: 'less' }, true, true)).toMatchObject({
        tailArea: 0.001,
        criticalSeed: 73,
        side: 'less',
    });
    expect(parseStudentState({ tailArea: 0.41, side: 'other' }, true, true)).toMatchObject({
        tailArea: 0.05,
        side: 'two-sided',
    });
});

test('each simulated two-sided cutoff leaves the requested number of statistics in both tails combined', () => {
    const pairs = new Float64Array(2 * CUTOFF_DRAWS);
    for (let i = 0; i < CUTOFF_DRAWS; i++) {
        pairs[2 * i] = ((i % 2 ? -1 : 1) * (i + 1)) / 10000;
        pairs[2 * i + 1] = 0.25;
    }
    const { scores, cutoffs } = simulatedCutoffs(pairs, 4);
    expect(scores[0]).toBeCloseTo(0.0004);
    expect(scores[1]).toBeCloseTo(-0.0008);
    TAIL_AREAS.forEach((p, i) => {
        expect(scores.filter((t) => Math.abs(t) > cutoffs[i])).toHaveLength(Math.round(p * CUTOFF_DRAWS));
    });
    expect(cutoffs[TAIL_AREAS.indexOf(0.05)]).toBeCloseTo(3.8002, 6);
});

test('one-sided cutoffs use the signed ranks of the same simulated statistics', () => {
    const pairs = new Float64Array(2 * CUTOFF_DRAWS);
    for (let i = 0; i < CUTOFF_DRAWS; i++) {
        pairs[2 * i] = i - 4000;
        pairs[2 * i + 1] = 5;
    }
    const left = simulatedCutoffs(pairs, 5, 'less');
    const right = simulatedCutoffs(pairs, 5, 'greater');
    expect(left.scores).toEqual(right.scores);
    TAIL_AREAS.forEach((p, i) => {
        const count = Math.round(p * CUTOFF_DRAWS);
        expect(left.scores.filter((t) => t < left.cutoffs[i])).toHaveLength(count);
        expect(right.scores.filter((t) => t > right.cutoffs[i])).toHaveLength(count);
    });
});

test('each ratio comes from the sample just inside the selected tail', () => {
    const pairs = new Float64Array(CUTOFF_DRAWS * 2);
    for (let i = 0; i < CUTOFF_DRAWS; i++) {
        const sd = 0.5 + i / CUTOFF_DRAWS;
        const t = ((i % 2 ? -1 : 1) * (i + 1)) / 1000;
        pairs[2 * i] = (t * sd) / Math.sqrt(20);
        pairs[2 * i + 1] = sd * sd;
    }
    for (const side of ['less', 'greater', 'two-sided'] as const) {
        const { scores, cutoffs, ratios } = simulatedCutoffs(pairs, 20, side);
        cutoffs.forEach((cutoff, k) => {
            const distance = scores.map((t) =>
                side === 'less' ? cutoff - t : side === 'greater' ? t - cutoff : Math.abs(t) - cutoff,
            );
            const index = distance.indexOf(Math.min(...distance.filter((x) => x > 0)));
            expect(ratios[k]).toBeCloseTo(1 / (0.5 + index / CUTOFF_DRAWS), 10);
        });
    }
});
