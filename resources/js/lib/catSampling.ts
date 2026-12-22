import type { Stats } from './stats';
import { quickselect } from 'd3-array';
import { SHAPES, shapeHeights } from './populations';
import { measurement } from './units';
import { seeded } from './spread';
import { type Moments, randomSeed } from './examples';

// Fictional outdoor distances on a quarter-kilometer grid, peaking at 2.5 km.
export const KM = 0.25;
export const CAT_WEIGHTS = Array.from({ length: 39 }, (_, i) => {
    const ratio = (i * KM) / 2.5;
    return +(0.9 * ratio ** 3 * Math.exp(3 * (1 - ratio))).toFixed(3);
});
export const MAX_KM = (CAT_WEIGHTS.length - 1) * KM;

export const CAT_SHAPES = SHAPES.map(({ id, label }) => {
    const weights = shapeHeights(id, CAT_WEIGHTS.length);
    if (id === 'spike') {
        // A single occupied distance would give every sample exactly the same mean.
        const peak = weights.indexOf(1);
        weights[peak - 1] = weights[peak + 1] = 0.2;
        weights[peak - 2] = weights[peak + 2] = 0.05;
    }
    return { id, label, weights };
});

// The second village adds 3 indoor cats for every 2 outdoor cats.
// Normalize the bar heights for the editor without changing the outdoor proportions.
export function withIndoorCats(outdoor: number[]) {
    const weights = [...outdoor];
    weights[0] += 1.5 * outdoor.reduce((sum, w) => sum + w, 0);
    const peak = weights[0];
    return weights.map((w) => w / peak);
}

export const DRAWS = 10_000_000;
export const MAX_CATS = 1000;
export const COMPARISON_DRAWS = 10_000;
// Each draw count can be split into two 2.5% tails and a middle 95%.
export const MEAN_DRAW_COUNTS = [200, 1_000, COMPARISON_DRAWS, 100_000, 1_000_000];
const DEFAULT_SAMPLE_SIZE = 20;
export const STATISTICS = [
    { key: 'mean', label: 'Mean' },
    { key: 'median', label: 'Median' },
    { key: 'variance', label: 'Variance' },
    { key: 'sd', label: 'SD' },
    { key: 'maximum', label: 'Maximum' },
] as const;
export type Statistic = (typeof STATISTICS)[number]['key'];
export const DISTRIBUTION_STATS = STATISTICS.filter(({ key }) => key !== 'variance');

// Only seed visible controls. The same bounds as saved explorations apply in parseCatState.
export function catDefaults(url: string) {
    const query = new URL(url, 'https://gauss.fyi').searchParams;
    const number = (key: string) => {
        const value = query.get(key);
        return value && /^\d+$/.test(value) ? Number(value) : undefined;
    };
    const n = number('n');
    return {
        n,
        sampleSize: n,
        manySize: n,
        distributionSize: n,
        precisionSize: n,
        uncertaintySize: n,
        includeIndoor: query.get('indoor') === '1',
        statistic: query.get('statistic'),
        distributionStatistic: query.get('statistic'),
        precisionDraws: number('draws'),
        level: number('level'),
    };
}

export function parseCatState(raw: unknown) {
    const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const integer = (value: unknown, min: number, max: number, fallback: number) =>
        typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
    const weights = (value: unknown) => {
        if (
            !Array.isArray(value) ||
            (value.length !== CAT_WEIGHTS.length && value.length !== 25) ||
            !value.every((v) => typeof v === 'number' && v >= 0 && v <= 1) ||
            !value.some((v) => v >= 0.001)
        )
            return null;
        // Old shares ended at 6 km. Preserve those distances and add empty bins.
        return CAT_WEIGHTS.map((_, i): number => value[i] ?? 0);
    };
    const village = weights(data.weights) ?? CAT_WEIGHTS;
    const uncertaintySize = integer(data.uncertaintySize, 2, MAX_CATS, DEFAULT_SAMPLE_SIZE);
    const cases = data.uncertaintyCats;
    const uncertaintyCats: number[] | null =
        Array.isArray(cases) &&
        cases.length === uncertaintySize &&
        cases.every((value) => typeof value === 'number' && village[value / KM] > 0)
            ? cases
            : null;
    const sampleSize = integer(data.sampleSize, 2, MAX_CATS, DEFAULT_SAMPLE_SIZE);
    const sampleSeed = integer(data.sampleSeed, 0, 0xffff_ffff, -1);
    const sizes = data.drawSizes;
    const drawSizes: number[] =
        sampleSeed < 0
            ? []
            : Array.isArray(sizes) && sizes.length && sizes.every((n) => Number.isInteger(n) && n >= 2 && n <= MAX_CATS)
              ? sizes
              : [sampleSize];
    // Older shared links predate the single-sample step.
    const step = integer(data.step, 0, 6, 0);
    const legacy = data.sampleSize === undefined && data.count !== undefined;
    return {
        weights: village,
        includeIndoor: data.includeIndoor === true,
        mixedWeights: weights(data.mixedWeights),
        step: legacy && (step === 1 || step === 2) ? step + 1 : step,
        sampleSize,
        sampleSeed,
        drawSizes,
        manySize: integer(data.manySize, 2, MAX_CATS, DEFAULT_SAMPLE_SIZE),
        distributionSize: integer(data.distributionSize, 2, MAX_CATS, DEFAULT_SAMPLE_SIZE),
        distributionStatistic: DISTRIBUTION_STATS.find(({ key }) => key === data.distributionStatistic)?.key ?? 'mean',
        distributionSeed: integer(data.distributionSeed, 0, 0xffff_ffff, -1),
        n: integer(data.n, 1, MAX_CATS, DEFAULT_SAMPLE_SIZE),
        precisionDraws: MEAN_DRAW_COUNTS.find((count) => count === data.precisionDraws) ?? COMPARISON_DRAWS,
        precisionSize: integer(data.precisionSize, 1, MAX_CATS, DEFAULT_SAMPLE_SIZE),
        uncertaintySize,
        uncertaintyCats,
        uncertaintySeed: integer(data.uncertaintySeed, 0, 0xffff_ffff, -1),
        precisionSeed: integer(data.precisionSeed, 0, 0xffff_ffff, -1),
        count: integer(data.count, 0, DRAWS, 1),
        statistic: STATISTICS.find(({ key }) => key === data.statistic)?.key ?? 'mean',
    };
}

function medianFromCounts(counts: ArrayLike<number>, total: number, step: number) {
    let middle = 0;
    let cumulative = counts[0];
    while (cumulative < total / 2) cumulative += counts[++middle];
    const lower = middle;
    while (cumulative <= total / 2) cumulative += counts[++middle];
    return ((lower + middle) * step) / 2;
}

// When each bin represents one possible sample mean, its count is the exact frequency.
export function meanLocations(counts: Uint32Array, start: number, step: number) {
    const total = counts.reduce((sum, count) => sum + count, 0);
    if (!total) return undefined;
    const median = start + medianFromCounts(counts, total, step);
    const peak = Math.max(...counts);
    const modes: number[] = [];
    counts.forEach((count, i) => {
        if (count === peak) modes.push(start + i * step);
    });
    return { median, modes };
}

// Even-sized samples can have medians halfway between two distance ticks.
// Count those exact values so playback never has to sort millions of draws.
export class RunningCatMedian {
    private counts = new Uint32Array(2 * CAT_WEIGHTS.length - 1);
    private values?: Float64Array;
    private n = 0;

    of(values: Float64Array, shown: number) {
        if (values !== this.values || shown < this.n) {
            this.values = values;
            this.counts.fill(0);
            this.n = 0;
        }
        const step = KM / 2;
        for (; this.n < shown; this.n++) this.counts[values[this.n] / step]++;
        return shown ? medianFromCounts(this.counts, shown, step) : undefined;
    }
}

export function catPopulation(weights: number[]) {
    const total = weights.reduce((a, b) => a + b, 0);
    const average = (fn: (value: number) => number) => weights.reduce((s, w, i) => s + w * fn(i * KM), 0) / total;
    const first = weights.findIndex((weight) => weight > 0);
    const mean = weights[first] === total ? first * KM : average((x) => x);
    const sd = Math.sqrt(average((x) => (x - mean) ** 2));
    const moments: Moments = { mean, sd, skewness: sd ? average((x) => ((x - mean) / sd) ** 3) : 0 };
    const median = medianFromCounts(weights, total, KM);
    const maximum = weights.findLastIndex((weight) => weight > 0) * KM;
    return { moments, zero: weights[0] / total, median, maximum };
}

export function sampleCats(weights: number[], seed: number, n: number, count: number, start = 0) {
    const random = seeded(seed, start * n);
    let total = 0;
    const cumulative = weights.map((w) => (total += w));
    const values = new Float64Array(n * count);
    const means = new Float64Array(count);
    for (let i = 0; i < count; i++) {
        let sum = 0;
        for (let j = 0; j < n; j++) {
            const point = random() * total;
            let bin = 0;
            while (bin < cumulative.length - 1 && point >= cumulative[bin]) bin++;
            values[i * n + j] = bin * KM;
            sum += bin * KM;
        }
        means[i] = sum / n;
    }
    return { values, means, size: n };
}

export function oneCatSample(weights: number[], seed: number, size: number) {
    return catSampleStats(sampleCats(weights, seed, size, 1).values);
}

export function catSampleStats(values: Float64Array) {
    const average = values.reduce((sum, value) => sum + value, 0) / values.length;
    const ss = values.reduce((sum, value) => sum + (value - average) ** 2, 0);
    const sd = Math.sqrt(ss / (values.length - 1));
    return { values, average, sd, se: sd / Math.sqrt(values.length) };
}

export const villageMoments = catPopulation(CAT_WEIGHTS).moments;

// Match the village's mean and SD. For normal samples, z and s/σ are independent.
export function normalIntervals(stats: Stats, seed: number, n: number, start: number, count: number) {
    const pairs = stats.normal_t_components(n, start, count, seed);
    const se = villageMoments.sd / Math.sqrt(n);
    for (let i = 0; i < pairs.length; i += 2) {
        pairs[i] = villageMoments.mean + pairs[i] * se;
        pairs[i + 1] *= se;
    }
    return pairs;
}

// The worker stores one mean and standard error per sample.
export function catEstimateAt(samples: Float64Array, index: number) {
    return { average: samples[2 * index], se: samples[2 * index + 1] };
}

export function catInterval(sample: ReturnType<typeof catEstimateAt>, mu: number, critical: number) {
    const mean = sample.average;
    const half = critical * sample.se;
    return { mean, half, misses: mu < mean - half || mu > mean + half };
}

export function intervalStatistics(samples: Float64Array, mu: number, critical: number, level: number) {
    // Place bin boundaries at both critical values so each red bar counts only misses.
    const central = Math.max(4, Math.min(16, Math.round(critical / 0.25)));
    const step = critical / central;
    const side = Math.max(central + 4, Math.round(5 / step));
    const edge = side * step;
    const bins = Array<number>(2 * side).fill(0);
    const size = samples.length / 2;
    const scores = new Float64Array(size);
    let count = 0;
    let contained = 0;
    let below = 0;
    let extent = 0;
    for (let i = 0; i < size; i++) {
        const sample = catEstimateAt(samples, i);
        const { mean, half, misses } = catInterval(sample, mu, critical);
        if (!misses) contained++;
        else if (mean < mu) below++;
        extent = Math.max(extent, Math.abs(mean - mu) + half);
        if (sample.se === 0) continue;
        const t = (mean - mu) / sample.se;
        scores[count++] = t;
        const distance = Math.floor(Math.abs(t) / step);
        const offset = Math.min(side - 1, misses ? Math.max(central, distance) : Math.min(central - 1, distance));
        bins[t < 0 ? side - 1 - offset : side + offset]++;
    }
    const tail = (100 - level) / 2;
    const percentile = (p: number) => {
        const rank = ((count - 1) * p) / 100;
        // Select only the two neighboring scores, without sorting a million values on every frame.
        const k = Math.floor(rank);
        quickselect(scores, k, 0, count - 1);
        const lower = scores[k];
        if (rank === k) return lower;
        quickselect(scores, k + 1, k + 1, count - 1);
        return lower + (rank - k) * (scores[k + 1] - lower);
    };
    const bounds = count > 1 ? [percentile(tail), percentile(100 - tail)] : undefined;
    return {
        bins,
        central,
        step,
        edge,
        count,
        excluded: size - count,
        bounds,
        tail,
        contained,
        below,
        above: size - contained - below,
        extent,
    };
}

type CatState = ReturnType<typeof parseCatState>;

// Only the most recent seed and the sample sizes are needed to replay the draws.
export function nextCatDraw({ sampleSeed, sampleSize, drawSizes }: CatState) {
    return {
        sampleSeed: sampleSeed < 0 ? randomSeed() : (sampleSeed + 1) >>> 0,
        drawSizes: [sampleSize, ...drawSizes],
    };
}

export function catDrawHistory(weights: number[], sampleSeed: number, drawSizes: number[]) {
    const { moments } = catPopulation(weights);
    const draws = drawSizes.map((size, i) => {
        const sample = oneCatSample(weights, (sampleSeed - i) >>> 0, size);
        return {
            ...sample,
            number: drawSizes.length - i,
            meanError: sample.average - moments.mean,
            sdError: sample.sd - moments.sd,
        };
    });
    return { moments, draws };
}

// Each chunk can start at any draw. Reuse a single frequency table for medians
// so even very large runs never allocate a matrix of individual measurements.
export function catStatistics(
    weights: number[],
    seed: number,
    size: number,
    statistic: Statistic | 'interval',
    start: number,
    count: number,
) {
    const random = seeded(seed, start * size);
    let total = 0;
    const cumulative = weights.map((w) => (total += w));
    const lookup = new Uint8Array(256);
    let first = 0;
    for (let i = 0; i < lookup.length; i++) {
        while (first < weights.length - 1 && (i / lookup.length) * total >= cumulative[first]) first++;
        lookup[i] = first;
    }
    const pairs = statistic === 'interval';
    const spread = pairs || statistic === 'variance' || statistic === 'sd';
    const frequencies = new Uint16Array(weights.length);
    const values = new Float64Array(pairs ? count * 2 : count);
    for (let i = 0; i < count; i++) {
        let sum = 0;
        let squares = 0;
        let max = 0;
        for (let j = 0; j < size; j++) {
            const u = random();
            let bin = lookup[(u * lookup.length) | 0];
            while (bin < weights.length - 1 && u * total >= cumulative[bin]) bin++;
            sum += bin;
            if (spread) squares += bin * bin;
            if (statistic === 'maximum' && bin > max) max = bin;
            if (statistic === 'median') frequencies[bin]++;
        }
        if (statistic === 'mean') values[i] = (sum * KM) / size;
        if (statistic === 'maximum') values[i] = max * KM;
        if (spread) {
            const variance = ((size * squares - sum * sum) * KM ** 2) / (size * (size - 1));
            if (pairs) {
                values[2 * i] = (sum * KM) / size;
                values[2 * i + 1] = Math.sqrt(variance / size);
            } else {
                values[i] = statistic === 'sd' ? Math.sqrt(variance) : variance;
            }
        }
        if (statistic === 'median') {
            values[i] = medianFromCounts(frequencies, size, KM);
            frequencies.fill(0);
        }
    }
    return values;
}

// Trim by rank so a tied distance at a cutoff doesn't change the number retained.
export function middle95(values: Float64Array) {
    if (!values.length) return undefined;
    const sorted = values.slice().sort();
    const tail = Math.round(sorted.length / 40);
    const lower = sorted[tail];
    const upper = sorted[sorted.length - 1 - tail];
    return { tail, kept: sorted.length - 2 * tail, lower, upper, width: upper - lower };
}

export const Z99 = 2.576;
const miles = measurement('us', 'km');

// Keep the same window across runs. Widen only when the outer band would be cut off.
export function standardErrorScale({ mean, sd }: Moments, n: number) {
    const radius = (Z99 * sd) / Math.sqrt(n);
    const halfWidth = n === 1000 ? 0.5 : 1;
    const lo = Math.min(2 - halfWidth, Math.floor(miles.value(mean - radius) * 2) / 2);
    const hi = Math.max(2 + halfWidth, Math.ceil(miles.value(mean + radius) * 2) / 2);
    const domain: [number, number] = [miles.source(lo), miles.source(hi)];
    const step = KM / n;
    // Keep bins on the sample-mean grid, with several bars per standard error.
    const target = Math.max(sd / (5 * Math.sqrt(n)), sd / 80);
    const binWidth = step * Math.max(1, Math.round(target / step));
    return { domain, binWidth, pixelsPerDensity: 40 * sd };
}

export function meanCurve({ mean, sd }: Pick<Moments, 'mean' | 'sd'>, n: number, min = mean, max = mean) {
    const spread = sd / Math.sqrt(n);
    if (!spread) return undefined;
    const step = KM / n;
    const lo = Math.floor(Math.min(mean - 4 * spread, min) / step) * step;
    const hi = Math.ceil(Math.max(mean + 4 * spread, max) / step) * step;
    const xs = Float64Array.from({ length: 201 }, (_, i) => lo + ((hi - lo) * i) / 200);
    const density = xs.map((x) => Math.exp(-0.5 * ((x - mean) / spread) ** 2) / (spread * Math.sqrt(2 * Math.PI)));
    return { mean, sd: spread, xs, density };
}

export function meanBand(
    { mean, sd }: Pick<Moments, 'mean' | 'sd'>,
    n: number,
    multiple: number,
    values: Float64Array,
) {
    const se = sd / Math.sqrt(n);
    const lower = mean - multiple * se;
    const upper = mean + multiple * se;
    let inside = 0;
    for (const value of values) {
        if (value >= lower && value <= upper) inside++;
    }
    return { se, lower, upper, inside };
}
