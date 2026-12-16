import { expect, test } from 'vite-plus/test';
import {
    CAT_WEIGHTS,
    DRAWS,
    FIVE,
    catDrawHistory,
    catPopulation,
    nextCatDraw,
    catStatistics,
    meanCurve,
    oneCatSample,
    parseCatState,
    sampleCats,
} from '../resources/js/lib/catSampling';

test('indoor cats are a point mass at zero and extending a run keeps the initial five cats', () => {
    const first = sampleCats(CAT_WEIGHTS, 20260101, FIVE, 1);
    const run = sampleCats(CAT_WEIGHTS, 20260101, FIVE, DRAWS);
    expect([...first.values]).toEqual([1.75, 2.25, 0, 0, 0.5]);
    expect(run.values.slice(0, FIVE)).toEqual(first.values);
    expect(run.means[0]).toBe(0.9);
    const { zero } = catPopulation(CAT_WEIGHTS);
    expect(zero).toBeGreaterThan(0.5);
    expect(run.values.filter((v) => v === 0).length / run.values.length).toBeCloseTo(zero, 1);
});

test('the same samples give four statistics without sorting the original draws', () => {
    const samples = { size: 5, values: Float64Array.of(2, 0, 2, 0, 0, 0, 0, 0, 0, 0), means: Float64Array.of(0.8, 0) };
    expect([...catStatistics(samples, 'mean')]).toEqual([0.8, 0]);
    expect([...catStatistics(samples, 'median')]).toEqual([0, 0]);
    expect(catStatistics(samples, 'variance')[0]).toBeCloseTo(1.2);
    expect([...catStatistics(samples, 'maximum')]).toEqual([2, 0]);
    expect(samples.values[0]).toBe(2);
});

test('one cat reproduces the population and the reference curve uses the sampling SD', () => {
    const run = sampleCats(CAT_WEIGHTS, 136, 1, 500);
    expect(run.means).toEqual(run.values);
    const { moments } = catPopulation(CAT_WEIGHTS);
    const means = sampleCats(CAT_WEIGHTS, 136, 25, DRAWS).means;
    const curve = meanCurve(moments, 25, means)!;
    expect(curve.sd).toBeCloseTo(moments.sd / 5);
    expect(curve.mean).toBe(moments.mean);
    expect(curve.xs[0]).toBeLessThanOrEqual(Math.min(...means));
    expect(curve.xs.at(-1)).toBeGreaterThanOrEqual(Math.max(...means) - 1e-12);
});

test('a single spike is constant and invalid shares fall back to the fictional population', () => {
    const weights = CAT_WEIGHTS.map((_, i) => (i === 3 ? 0.1 : 0));
    const samples = sampleCats(weights, 5, 5, 100);
    expect(samples.means.every((x) => x === 0.75)).toBe(true);
    expect(meanCurve(catPopulation(weights).moments, 5, samples.means)).toBeUndefined();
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
    expect([...sample.values]).toEqual([1.75, 2.25, 0, 0, 0.5]);
    expect(sample.average).toBe(0.9);
    expect(sample.sd).toBeCloseTo(Math.sqrt(4.325 / 4));
    const oneSpike = CAT_WEIGHTS.map((_, i) => Number(i === 8));
    expect(oneCatSample(oneSpike, 7, 50)).toMatchObject({ average: 2, sd: 0 });
});

test('the one-sample step can be shared without changing the destination of old links', () => {
    const state = { ...parseCatState(null), step: 1, sampleSize: 12, sampleSeed: 35, drawSizes: [12, 5] };
    expect(parseCatState(state)).toEqual(state);
    expect(parseCatState({ step: 1, count: 10 }).step).toBe(2);
    expect(parseCatState({ step: 2, count: 1 }).step).toBe(3);
    expect(parseCatState({ sampleSize: 1 }).sampleSize).toBe(5);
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
    expect(parseCatState({ sampleSeed: 42, drawSizes: [1, 20000000] }).drawSizes).toEqual([5]);
});

test('even samples average the two middle cats and use the selected size for variance', () => {
    const samples = { size: 4, values: Float64Array.of(2, 1, 4, 0, 2, 0, 0, 0), means: Float64Array.of(1.75, 0.5) };
    expect([...catStatistics(samples, 'median')]).toEqual([1.5, 0]);
    expect([...catStatistics(samples, 'maximum')]).toEqual([4, 2]);
    expect(catStatistics(samples, 'variance')[1]).toBe(1);
    expect([...samples.values]).toEqual([2, 1, 4, 0, 2, 0, 0, 0]);
});

test('larger runs preserve earlier draws and the chosen size in shared links', () => {
    const state = parseCatState({ manySize: 10, count: 100_000 });
    expect(state).toMatchObject({ manySize: 10, count: 100_000 });
    expect(parseCatState({ manySize: 1 }).manySize).toBe(5);
    const first = sampleCats(CAT_WEIGHTS, 123, state.manySize, 10_000);
    const large = sampleCats(CAT_WEIGHTS, 123, state.manySize, state.count);
    expect(large.means.slice(0, first.means.length)).toEqual(first.means);
    expect(large.means.length).toBe(100_000);
});
