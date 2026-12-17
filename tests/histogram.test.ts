import { expect, test } from 'vite-plus/test';
import { fitTicks, pileScale } from '../resources/js/components/viz/DotPile';
import { CAT_WEIGHTS, KM, catPopulation, standardErrorScale } from '../resources/js/lib/catSampling';
import { binCounts, binOf } from '../resources/js/lib/histogram';

test('small panels retain the zero tick beneath the indoor cat spike', () => {
    expect(fitTicks([-2, 0, 2, 4], (x) => x.toFixed(2), 124)).toEqual([0, 4]);
});

test('the 50-cat histogram assigns two possible means to each interior 0.01 km bin', () => {
    const domain: [number, number] = [0, 2];
    const scale = pileScale(domain, 670, 10_000_000, 0.33, false, KM / 50);
    expect(scale.binWidth).toBe(0.01);
    // Give every possible mean in the visible range the same weight.
    const means = Float64Array.from({ length: 401 }, (_, i) => (i * KM) / 50);
    const counts = binCounts(means, means.length, domain, scale.binWidth);
    expect(counts).toHaveLength(scale.bins);
    expect(counts[0]).toBe(1);
    expect([...new Set(counts.slice(1))]).toEqual([2]);
});

test.each([0, -2.25, 0.72])('ties go to the higher bin without moving nearby observations (origin %s)', (origin) => {
    const domain: [number, number] = [origin, origin + 2];
    for (const boundary of [0.005, 0.565, 0.595, 1.005, 1.065]) {
        const higher = Math.round(boundary * 100 + 0.5);
        expect(binOf(origin + boundary - 1e-12, domain, 0.01)).toBe(higher - 1);
        expect(binOf(origin + boundary, domain, 0.01)).toBe(higher);
        expect(binOf(origin + boundary + 1e-12, domain, 0.01)).toBe(higher);
    }
});

test('a domain ending on a boundary includes the final observation', () => {
    const domain: [number, number] = [0, 0.565];
    const counts = binCounts(Float64Array.of(domain[1]), 1, domain, 0.01);
    expect(counts).toHaveLength(58);
    expect(counts[57]).toBe(1);
});

test('narrow bins far from zero keep their centers and nearby values', () => {
    const origin = 1e15;
    const domain: [number, number] = [origin, origin + 5];
    expect(binOf(origin, domain, 1)).toBe(0);
    expect(binOf(origin + 0.375, domain, 1)).toBe(0);
    expect(binOf(origin + 0.5, domain, 1)).toBe(1);
});

test('standard error keeps each distance in place while the mean distribution narrows and grows taller', () => {
    const { moments } = catPopulation(CAT_WEIGHTS);
    const at = (n: number) => {
        const { domain, binWidth, pixelsPerDensity } = standardErrorScale(moments, n);
        const se = moments.sd / Math.sqrt(n);
        const { x } = pileScale(domain, 670, 10_000, se, true, KM / n, binWidth);
        expect(binWidth / (KM / n)).toBeCloseTo(Math.round(binWidth / (KM / n)), 10);
        expect(domain[0]).toBeLessThanOrEqual(moments.mean - 2.576 * se);
        expect(domain[1]).toBeGreaterThanOrEqual(moments.mean + 2.576 * se);
        return {
            domain,
            mean: x(moments.mean),
            width: x(moments.mean + se) - x(moments.mean - se),
            peak: pixelsPerDensity / (se * Math.sqrt(2 * Math.PI)),
        };
    };
    const initial = at(10);
    expect(initial.domain).toEqual([1.609344, 3 * 1.609344]);
    for (const small of [at(1), at(5)]) {
        expect(small.domain[0]).toBeLessThan(initial.domain[0]);
        expect(small.domain[1]).toBeGreaterThan(initial.domain[1]);
    }
    expect(at(1000).domain).toEqual([1.5 * 1.609344, 2.5 * 1.609344]);
    for (const n of [20, 50, 100, 999]) {
        const current = at(n);
        expect(current.domain).toEqual(initial.domain);
        expect(current.mean).toBe(initial.mean);
        expect(current.width).toBeCloseTo(initial.width / Math.sqrt(n / 10));
        expect(current.peak).toBeCloseTo(initial.peak * Math.sqrt(n / 10));
    }
});
