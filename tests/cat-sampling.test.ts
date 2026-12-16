import { expect, test } from 'vite-plus/test';
import {
    CAT_WEIGHTS,
    DRAWS,
    FIVE,
    catPopulation,
    fiveCatStatistics,
    meanCurve,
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
    const samples = { values: Float64Array.of(2, 0, 2, 0, 0, 0, 0, 0, 0, 0), means: Float64Array.of(0.8, 0) };
    expect([...fiveCatStatistics(samples, 'mean')]).toEqual([0.8, 0]);
    expect([...fiveCatStatistics(samples, 'median')]).toEqual([0, 0]);
    expect(fiveCatStatistics(samples, 'variance')[0]).toBeCloseTo(1.2);
    expect([...fiveCatStatistics(samples, 'maximum')]).toEqual([2, 0]);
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
