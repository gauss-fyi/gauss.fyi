import { expect, test } from 'vite-plus/test';
import { CAT_WEIGHTS, catStatistics, villageMoments } from '../resources/js/lib/catSampling';
import { caseState, cauchyMeans, eventCounts, schoolMeans, villageScores } from '../resources/js/lib/centralLimitCases';

test('the same village samples give asymmetric misses when the SE is estimated', () => {
    const samples = catStatistics(CAT_WEIGHTS, 346, 5, 'interval', 0, 100_000);
    const known = villageScores(samples, 5, false, 1.96);
    const estimated = villageScores(samples, 5, true, 2.776445);
    expect(known.values[0]).toBeCloseTo(((samples[0] - villageMoments.mean) * Math.sqrt(5)) / villageMoments.sd, 10);
    expect(estimated.values[0]).toBeCloseTo((samples[0] - villageMoments.mean) / samples[1], 10);
    expect(estimated.below / 100000).toBeCloseTo(0.055, 2);
    expect(estimated.above / 100000).toBeCloseTo(0.011, 2);
    expect(estimated.below).toBeGreaterThan(known.below);
    const point = villageScores(Float64Array.of(0, 0), 5, true, 2.776445);
    expect(point.below).toBe(1);
    expect(point.values).toHaveLength(0);
});

test('rare counts match the binomial mean and probability of zero events', () => {
    const counts = eventCounts(1000, 72, 50000);
    expect(Math.abs(counts.reduce((a, b) => a + b, 0) / counts.length - 1)).toBeLessThan(0.02);
    expect(counts.filter((x) => x === 0).length / counts.length).toBeCloseTo(0.999 ** 1000, 2);
});

test('half of the Cauchy means stay within one unit of zero at every size', () => {
    for (const size of [1, 100, 10000]) {
        const means = cauchyMeans(size, 420, 0, 1200);
        const fraction = means.filter((x) => Math.abs(x) <= 1).length / means.length;
        expect(Math.abs(fraction - 0.5)).toBeLessThan(0.05);
        expect(cauchyMeans(size, 420, 600, 10)).toEqual(means.slice(600, 610));
    }
});

test('sampling more schools is more informative than the same number of additional students within schools', () => {
    const samples = schoolMeans(10, 20, 0.2, 883, 10000);
    expect(samples.actual).toBeCloseTo(Math.sqrt(0.024), 10);
    expect(samples.independent).toBeCloseTo(1 / Math.sqrt(200), 10);
    expect(samples.observed).toBeCloseTo(samples.actual, 2);
    expect(schoolMeans(20, 20, 0.2, 883, 10000).observed).toBeLessThan(schoolMeans(10, 40, 0.2, 883, 10000).observed);
    const independent = schoolMeans(10, 20, 0, 883, 10000);
    expect(independent.actual).toBeCloseTo(independent.independent, 10);
    expect(independent.observed).toBeCloseTo(independent.independent, 2);
});

test('shared examples restore supported settings and bound the simulation size', () => {
    expect(caseState({ step: 2, schools: 20, correlation: 0.5, students: 1e9, rare: 0, cauchy: -1 })).toMatchObject({
        step: 2,
        schools: 20,
        correlation: 0.5,
        students: 20,
        rare: 1000,
        cauchy: 1,
    });
});
