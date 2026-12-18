import { expect, test, vi } from 'vite-plus/test';
import { parseSeed, randomSeed } from '../resources/js/lib/examples';
import {
    CAT_WEIGHTS,
    catDefaults,
    catSampleStats,
    withIndoorCats,
    DRAWS,
    RunningCatMedian,
    catDrawHistory,
    catPopulation,
    nextCatDraw,
    catStatistics,
    meanCurve,
    meanLocations,
    middle95,
    MEAN_DRAW_COUNTS,
    meanBand,
    oneCatSample,
    parseCatState,
    sampleCats,
} from '../resources/js/lib/catSampling';

test('cat walkthrough links initialize controls and ignore invalid or unrelated settings', () => {
    const defaults = catDefaults('/example?n=5&indoor=1&statistic=median&level=90&draws=200#normal-approximation');
    expect(defaults.level).toBe(90);
    expect(parseCatState(defaults)).toMatchObject({
        n: 5,
        includeIndoor: true,
        sampleSize: 5,
        statistic: 'median',
        precisionSize: 5,
        precisionDraws: 200,
    });
    const invalid = catDefaults('/example?n=1001&indoor=false&draws=7&statistic=foo&step=4&count=400');
    expect(parseCatState(invalid)).toEqual(parseCatState({}));
    expect(parseCatState(catDefaults('/example?n=5.9')).n).toBe(20);
});

test('sample mean annotations account for negative axis space, median midpoints and tied modes', () => {
    expect(meanLocations(new Uint32Array([0, 0, 4, 1, 1, 4]), -0.5, 0.25)).toEqual({
        median: 0.375,
        modes: [0, 0.75],
    });
    expect(meanLocations(new Uint32Array([0, 1, 3, 1]), -0.5, 0.25)).toEqual({ median: 0, modes: [0] });
    expect(meanLocations(new Uint32Array(3), 0, 0.25)).toBeUndefined();
});

test('early sampling steps start at twenty cats and keep shared sizes', () => {
    expect(parseCatState(null)).toMatchObject({ sampleSize: 20, manySize: 20, distributionSize: 20, n: 20 });
    const saved = { sampleSize: 5, manySize: 25, distributionSize: 50 };
    expect(parseCatState(saved)).toMatchObject(saved);
});

test('running cat median tracks the displayed draws across increments, resets and new runs', () => {
    const running = new RunningCatMedian();
    const values = new Float64Array([0, 0.125, 1, 0, 0]);
    expect(running.of(values, 0)).toBeUndefined();
    expect(running.of(values, 2)).toBe(0.0625);
    expect(running.of(values, 3)).toBe(0.125);
    expect(running.of(values, 5)).toBe(0);
    expect(running.of(values, 2)).toBe(0.0625);
    expect(running.of(new Float64Array([6, 6]), 2)).toBe(6);
});

test('the outdoor population has a moderate right tail and extending the run keeps the initial cats', () => {
    const first = sampleCats(CAT_WEIGHTS, 20260101, 5, 1);
    const run = sampleCats(CAT_WEIGHTS, 20260101, 5, 10_000);
    expect([...first.values]).toEqual([4.75, 5.5, 2, 1.5, 3.75]);
    expect(run.values.slice(0, 5)).toEqual(first.values);
    expect(run.means[0]).toBe(3.5);
    const { moments, zero, maximum } = catPopulation(CAT_WEIGHTS);
    expect(zero).toBe(0);
    expect(run.values.every((v) => v > 0)).toBe(true);
    expect(CAT_WEIGHTS.indexOf(Math.max(...CAT_WEIGHTS))).toBe(10);
    expect(maximum).toBe(9.5);
    expect(moments.skewness).toBeGreaterThan(0.5);
    expect(moments.skewness).toBeLessThan(1);
});

test.each([2, 5, 50, 100, 1000])('worker chunks reproduce all five statistics for samples of %i', (size) => {
    const seed = 20260101;
    const samples = sampleCats(CAT_WEIGHTS, seed, size, 15);
    for (const stat of ['mean', 'variance', 'sd', 'maximum', 'median'] as const) {
        const chunk = catStatistics(CAT_WEIGHTS, seed, size, stat, 5, 10);
        for (let i = 5; i < 15; i++) {
            const row = samples.values.slice(i * size, (i + 1) * size).sort();
            const mean = samples.means[i];
            const variance = row.reduce((s, x) => s + (x - mean) ** 2, 0) / (size - 1);
            const expected = {
                mean,
                variance,
                sd: Math.sqrt(variance),
                maximum: row[size - 1],
                median: (row[Math.floor(size / 2)] + row[Math.floor((size - 1) / 2)]) / 2,
            };
            expect(chunk[i - 5]).toBeCloseTo(expected[stat], 10);
        }
    }
});

test('adding indoor cats preserves the outdoor proportions and gives all-indoor samples a zero mean', () => {
    const mixed = withIndoorCats(CAT_WEIGHTS);
    const { moments, zero } = catPopulation(mixed);
    expect(zero).toBeCloseTo(0.6, 12);
    expect(moments.mean).toBeCloseTo(0.4 * catPopulation(CAT_WEIGHTS).moments.mean, 12);
    const means = catStatistics(mixed, 42, 5, 'mean', 0, 10000);
    expect(means.filter((x) => x === 0).length / means.length).toBeCloseTo(0.6 ** 5, 1);
    expect(means.every((x) => x >= 0)).toBe(true);
    expect(withIndoorCats([0, 1, 2])).toEqual([1, 1 / 4.5, 2 / 4.5]);
});

test('shared drawings stay separate and older 6 km drawings keep their original distance grid', () => {
    const mixedWeights = withIndoorCats(CAT_WEIGHTS);
    const state = parseCatState({ includeIndoor: true, mixedWeights });
    expect(state.weights).toEqual(CAT_WEIGHTS);
    expect(parseCatState(state)).toMatchObject({ includeIndoor: true, mixedWeights });
    expect(parseCatState({ includeIndoor: 'false', mixedWeights: [] })).toMatchObject({
        includeIndoor: false,
        mixedWeights: null,
    });
    const old = Array.from({ length: 25 }, (_, i) => Number(i === 24));
    const restored = parseCatState({ weights: old });
    expect(restored.weights).toHaveLength(CAT_WEIGHTS.length);
    expect(catPopulation(restored.weights).moments.mean).toBe(6);
});

test('one cat reproduces the population and the reference curve uses the sampling SD', () => {
    const run = sampleCats(CAT_WEIGHTS, 136, 1, 500);
    expect(run.means).toEqual(run.values);
    const { moments } = catPopulation(CAT_WEIGHTS);
    const means = sampleCats(CAT_WEIGHTS, 136, 25, 10_000).means;
    const curve = meanCurve(moments, 25, Math.min(...means), Math.max(...means))!;
    expect(curve.sd).toBeCloseTo(moments.sd / 5);
    expect(curve.mean).toBe(moments.mean);
    expect(curve.xs[0]).toBeLessThanOrEqual(Math.min(...means));
    expect(curve.xs.at(-1)).toBeGreaterThanOrEqual(Math.max(...means) - 1e-12);
});

test('a single spike is constant and invalid shares fall back to the fictional population', () => {
    const weights = CAT_WEIGHTS.map((_, i) => (i === 3 ? 0.1 : 0));
    const samples = sampleCats(weights, 5, 5, 100);
    expect(samples.means.every((x) => x === 0.75)).toBe(true);
    expect(meanCurve(catPopulation(weights).moments, 5, 0.75, 0.75)).toBeUndefined();
    expect(parseCatState({ weights: weights.map(() => 0), step: -1, n: 1e8, statistic: 'other' })).toEqual(
        parseCatState(null),
    );
    expect(parseCatState({ weights, n: 30, statistic: 'median' })).toMatchObject({
        weights,
        n: 30,
        statistic: 'median',
    });
});

test('one sample uses the drawn population and the n minus one sample SD', () => {
    const sample = oneCatSample(CAT_WEIGHTS, 20260101, 5);
    expect([...sample.values]).toEqual([4.75, 5.5, 2, 1.5, 3.75]);
    expect(sample.average).toBe(3.5);
    expect(sample.sd).toBeCloseTo(Math.sqrt(11.875 / 4));
    const oneSpike = CAT_WEIGHTS.map((_, i) => Number(i === 8));
    expect(oneCatSample(oneSpike, 7, 50)).toMatchObject({ average: 2, sd: 0 });
});

test('the one-sample step can be shared without changing the destination of old links', () => {
    const state = { ...parseCatState(null), step: 1, sampleSize: 12, sampleSeed: 35, drawSizes: [12, 5] };
    expect(parseCatState(state)).toEqual(state);
    expect(parseCatState({ step: 1, count: 10 }).step).toBe(2);
    expect(parseCatState({ step: 2, count: 1 }).step).toBe(3);
    expect(parseCatState({ sampleSize: 1 }).sampleSize).toBe(20);
});

test('a draw reports signed sampling errors relative to the population drawn on page one', () => {
    const weights = [1, 1];
    const { moments, draws } = catDrawHistory(weights, 20260101, [5, 2]);
    expect(moments.mean).toBe(0.125);
    expect(moments.sd).toBe(0.125);
    for (const draw of draws) {
        expect(draw.meanError).toBeCloseTo(draw.average - 0.125);
        expect(draw.sdError).toBeCloseTo(draw.sd - 0.125);
    }
    expect(catDrawHistory([0, 1], 10, [5]).draws[0]).toMatchObject({ meanError: 0, sdError: 0 });
});

test('changing sample size keeps earlier draws and a new draw goes first even when the seed wraps', () => {
    const state = parseCatState({ sampleSize: 5, sampleSeed: 0xffff_ffff });
    const first = catDrawHistory(state.weights, state.sampleSeed, state.drawSizes).draws[0];
    const next = nextCatDraw({ ...state, sampleSize: 25 });
    const { draws } = catDrawHistory(state.weights, next.sampleSeed, next.drawSizes);
    expect(draws[0].number).toBe(2);
    expect(draws[0].values.length).toBe(25);
    expect(draws[1]).toEqual(first);
    expect(parseCatState({ ...state, ...next }).drawSizes).toEqual([25, 5]);
    expect(parseCatState({ sampleSeed: -1, drawSizes: [25, 5] }).drawSizes).toEqual([]);
    expect(parseCatState({ sampleSeed: 42, drawSizes: [1, 20000000] }).drawSizes).toEqual([20]);
});

test('a ten million draw share keeps its size and replays across the random generator period', () => {
    const state = parseCatState({ manySize: 1000, sampleSize: 1000, n: 1000, count: 10_000_000 });
    expect(state).toMatchObject({ manySize: 1000, sampleSize: 1000, n: 1000, count: 10_000_000 });
    expect(DRAWS).toBe(10_000_000);
    expect(parseCatState({ manySize: 1 }).manySize).toBe(20);
    const start = Math.floor(2 ** 32 / 1000);
    const run = catStatistics(CAT_WEIGHTS, 42, 1000, 'mean', start, 3);
    expect(run.slice(1)).toEqual(catStatistics(CAT_WEIGHTS, 42, 1000, 'mean', start + 1, 2));
    const last = sampleCats(CAT_WEIGHTS, 42, 1000, 1, DRAWS - 1);
    expect(last.means).toEqual(catStatistics(CAT_WEIGHTS, 42, 1000, 'mean', DRAWS - 1, 1));
});

test('the population median accounts for cats at home and gaps between equally weighted groups', () => {
    expect(catPopulation(CAT_WEIGHTS).median).toBe(3);
    expect(catPopulation(withIndoorCats(CAT_WEIGHTS)).median).toBe(0);
    expect(catPopulation([1, 0, 0, 1]).median).toBe(0.375);
    expect(catPopulation([0, 0, 1]).median).toBe(0.5);
    expect(catPopulation([1, 0, 1, 0, 0]).maximum).toBe(0.5);
    expect(catPopulation([1, 0, 0]).maximum).toBe(0);
});

test('the normal bands span one and two SEs and halve in width when sample size quadruples', () => {
    const { moments } = catPopulation(CAT_WEIGHTS);
    const values = new Float64Array();
    const one = meanBand(moments, 20, 1, values);
    const two = meanBand(moments, 20, 2, values);
    expect(one.se).toBeCloseTo(moments.sd / Math.sqrt(20));
    expect(two.upper - two.lower).toBeCloseTo(2 * (one.upper - one.lower));
    expect(meanBand(moments, 80, 2, values).se).toBe(one.se / 2);
});

test('the shaded range counts actual means at either boundary and handles a constant population', () => {
    const values = new Float64Array([0, 1, 2, 3, 4]);
    expect(meanBand({ mean: 2, sd: 2 }, 4, 1, values)).toEqual({ se: 1, lower: 1, upper: 3, inside: 3 });
    expect(meanBand({ mean: 2, sd: 0 }, 4, 1.96, new Float64Array([2, 2]))).toEqual({
        se: 0,
        lower: 2,
        upper: 2,
        inside: 2,
    });
    const state = parseCatState({ step: 6, precisionSize: 1001, uncertaintySize: 1000 });
    expect(state).toMatchObject({ step: 6, precisionSize: 20, uncertaintySize: 1000 });
});

test('fresh runs draw new seeds and saved runs replay their original samples', () => {
    const random = vi
        .spyOn(Math, 'random')
        .mockReturnValueOnce(0)
        .mockReturnValueOnce(1 - 2 ** -32);
    try {
        const first = randomSeed();
        const second = randomSeed();
        expect(first).toBe(0);
        expect(second).toBe(0xffff_ffff);
        const restored = parseCatState({ distributionSeed: first, precisionSeed: second });
        expect(restored.distributionSeed).toBe(first);
        expect(restored.precisionSeed).toBe(second);
        const draw = (seed: number) => catStatistics(CAT_WEIGHTS, seed, 50, 'mean', 0, 20);
        expect(draw(first)).not.toEqual(draw(second));
        expect(draw(parseSeed(second))).toEqual(draw(second));
    } finally {
        random.mockRestore();
    }
});

test('a manually chosen sample uses the sample SD and can be reproduced from shared state', () => {
    const sample = parseCatState({ uncertaintySize: 4, uncertaintyCats: [1, 2, 3, 4] });
    expect(sample.uncertaintyCats).toEqual([1, 2, 3, 4]);
    const { average, sd, se } = catSampleStats(Float64Array.from(sample.uncertaintyCats!));
    expect(average).toBe(2.5);
    expect(sd).toBeCloseTo(Math.sqrt(5 / 3));
    expect(se).toBe(sd / 2);
    expect(parseCatState({ ...sample, uncertaintySize: 8 }).uncertaintyCats).toBeNull();
    expect(parseCatState({ ...sample, uncertaintyCats: [1, 2, 3, 200] }).uncertaintyCats).toBeNull();
    expect(parseCatState({ uncertaintySize: 1 }).uncertaintySize).toBe(20);
});

test('trimming the sorted means keeps exact counts, even when endpoint values tie', () => {
    const draws = Float64Array.from({ length: 200 }, (_, i) => 199 - i);
    expect(middle95(draws)).toEqual({ lower: 5, upper: 194, kept: 190, tail: 5, width: 189 });
    expect(draws[0]).toBe(199);
    expect(middle95(new Float64Array(10000).fill(2))).toEqual({
        lower: 2,
        upper: 2,
        width: 0,
        kept: 9500,
        tail: 250,
    });
    expect(middle95(new Float64Array())).toBeUndefined();
});

test('shared draw counts have whole ranks in each 2.5% tail', () => {
    for (const precisionDraws of MEAN_DRAW_COUNTS) {
        expect(precisionDraws % 40).toBe(0);
        expect(parseCatState({ precisionDraws }).precisionDraws).toBe(precisionDraws);
    }
    expect(parseCatState({ precisionDraws: 123 }).precisionDraws).toBe(10000);
});
