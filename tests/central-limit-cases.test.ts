import { expect, test } from 'vite-plus/test';
import { centralLimitState } from '../resources/js/components/concept/CentralLimitWalkthrough';
import { CAT_WEIGHTS, catStatistics, villageMoments } from '../resources/js/lib/catSampling';
import {
    caseState,
    cauchyMeans,
    commutePopulation,
    compareStandardErrors,
    homeShares,
    eventCounts,
    lotteryEarnings,
    normalScores,
    uniformMeanQuantile,
    uniformMeanSampler,
    schoolMeans,
    villageScores,
} from '../resources/js/lib/centralLimitCases';

test('the population examples keep separate sample sizes and draws', () => {
    expect(centralLimitState(undefined)).toMatchObject({
        scaleSize: 5,
        varianceSize: 5,
        normalSize: 1,
        normalCount: 1000,
        lotteryPeople: 1_000_000,
        lotteryChance: 0.00005,
        lotteryYears: 80,
        lotteryZ: false,
        commuteSize: 5,
        commuteCount: 10_000,
        homePercent: 25,
        skewCount: 10_000,
        bimodalCount: 10_000,
        rareCount: 10_000,
        villageCount: 100_000,
        shape: 'Heavy right skew',
        shapeSize: 5,
        bimodalSize: 5,
        rare: 1000,
        size: 100,
    });
    const saved = {
        step: 1,
        normalSize: 1,
        normalCount: 100_000,
        skewCount: 1000,
        bimodalCount: 100_000,
        rareCount: 1000,
        villageCount: 10_000,
        villageSeed: 901,
        normalSeed: 99,
        lotteryPeople: 100_000,
        lotteryChance: 0.001,
        lotteryYears: 10,
        lotterySeed: 18,
        lotteryZ: true,
        commuteSize: 20,
        commuteCount: 1000,
        commuteSeed: 999,
        homePercent: 0,
        shape: 'Moderate left skew',
        shapeSize: 20,
        skewSeed: 123,
        bimodalSize: 10,
        bimodalSeed: 201,
        rare: 5000,
    };
    expect(centralLimitState(saved)).toMatchObject(saved);
    expect(centralLimitState({ shape: 'Two humps', shapeSize: 2 })).toMatchObject({ bimodalSize: 2, shapeSize: 5 });
    expect(centralLimitState({ shape: 'Normal', shapeSize: 50 })).toMatchObject({ normalSize: 50, shapeSize: 5 });
});

test('working from home adds exact zeros and leaves the positive commute distribution unchanged', () => {
    const commuters = commutePopulation(0);
    expect(commuters.skewness).toBeGreaterThan(0);
    for (const share of homeShares) {
        const { weights, mean, sd } = commutePopulation(share);
        expect(weights.slice(1)).toEqual(commuters.weights.slice(1));
        expect(mean).toBeCloseTo(commuters.mean * (1 - share / 100), 10);
        const values = catStatistics(weights, 67, 1, 'mean', 0, 100000);
        expect(Math.abs(values.filter((x) => x === 0).length / values.length - share / 100)).toBeLessThan(0.005);
        const means = catStatistics(weights, 145, 5, 'mean', 0, 50000);
        const scores = means.map((x) => ((x - mean) * Math.sqrt(5)) / sd);
        expect(Math.abs(scores.reduce((sum, z) => sum + z, 0) / scores.length)).toBeLessThan(0.02);
        expect(Math.abs(scores.reduce((sum, z) => sum + z * z, 0) / scores.length - 1)).toBeLessThan(0.03);
    }
});

test('both denominators use the same means and only the estimated score can be undefined', () => {
    const stats = compareStandardErrors(Float64Array.of(6, 1, 10, 4, 8, 0), 4, 8, 2);
    expect([...stats.known]).toEqual([-2, 2, 0]);
    expect([...stats.estimated]).toEqual([-4, 1]);
    expect(stats.average).toBe(8);
    expect(centralLimitState({ village: 1000 }).village).toBe(1000);
});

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
    expect(point.average).toBe(0);
    expect(known.average).toBe(estimated.average);
    expect(villageScores(Float64Array.of(2, 0, 5, 0.3), 5, true, 2.776445).average).toBe(3.5);
});

test('a million daily lottery histories match the binomial distribution and the expected payout', () => {
    const people = 1_000_000;
    for (const years of [1, 80]) {
        const { days, frequencies, perWin, average, scores, sd } = lotteryEarnings(years, people, 349);
        expect(days).toBe(365 * years);
        expect(frequencies.reduce((sum, n) => sum + n, 0)).toBe(people);
        expect(perWin).toBe(1_000_000 / days);
        expect(Math.abs(frequencies[0] / people - 0.99995 ** days)).toBeLessThan(0.001);
        expect(Math.abs(average - 50)).toBeLessThan((5 * perWin * sd) / Math.sqrt(people));
        expect(average).toBeCloseTo(frequencies.reduce((sum, n, k) => sum + n * k * perWin, 0) / people, 9);
        const second = scores.reduce((sum, z, i) => sum + z * z * frequencies[i], 0) / people;
        expect(Math.abs(second - 1)).toBeLessThan(0.025);
    }
});

test('more expected wins reduce skewness in lifetime earnings', () => {
    const people = 100_000;
    const skewness = (chance: number) => {
        const { scores, frequencies, average, expectedWins } = lotteryEarnings(80, people, 153, chance);
        expect(expectedWins).toBeCloseTo(29_200 * chance);
        expect(Math.abs(average / (chance * 1_000_000) - 1)).toBeLessThan(0.015);
        return scores.reduce((sum, z, i) => sum + z ** 3 * frequencies[i], 0) / people;
    };
    expect(skewness(0.00005)).toBeGreaterThan(0.7);
    expect(Math.abs(skewness(0.005))).toBeLessThan(0.15);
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

test('standardized means of normal samples have the same spread even at small sizes', () => {
    for (const n of [1, 2, 5, 100]) {
        const scores = normalScores(n, 531, 0, 20000);
        expect(scores.slice(1500, 1510)).toEqual(normalScores(n, 531, 1500, 10));
        const central = scores.filter((z) => Math.abs(z) <= 1.96).length / scores.length;
        expect(Math.abs(central - 0.95)).toBeLessThan(0.007);
        expect(Math.abs(scores.reduce((a, b) => a + b, 0) / scores.length)).toBeLessThan(0.03);
    }
});

test('large uniform means use the uniform sum distribution and remain reproducible across chunks', () => {
    // Irwin–Hall probabilities for a standardized sum of 50 uniforms.
    const quantile = uniformMeanQuantile(50);
    expect(quantile(0.0226407591944)).toBeCloseTo(-2, 7);
    expect(quantile(0.159142325738)).toBeCloseTo(-1, 7);
    expect(quantile(0.5)).toBe(0);
    expect(quantile(1 - 0.159142325738)).toBeCloseTo(1, 7);
    const n = 100_000_000;
    expect(centralLimitState({ scaleSize: n, varianceSize: 50 })).toMatchObject({ scaleSize: n, varianceSize: 50 });
    const draw = uniformMeanSampler(n, 374, 0);
    const scores = draw(100_000);
    expect(draw(40)).toEqual(uniformMeanSampler(n, 374, 100_000)(40));
    expect(Math.abs(scores.reduce((sum, z) => sum + z, 0) / scores.length)).toBeLessThan(0.012);
    expect(Math.abs(scores.reduce((sum, z) => sum + z * z, 0) / scores.length - 1)).toBeLessThan(0.02);
});
