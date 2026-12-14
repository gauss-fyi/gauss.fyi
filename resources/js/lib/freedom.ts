// State and arithmetic for the degrees of freedom page: a few critters whose
// mean is fixed, so every value but one can move and the last is forced.
import { axesOf, pairsOf } from '@/lib/covariance';
import {
    type Critter,
    type CritterId,
    SUBJECTS,
    critterOf,
    normalShape,
    randomValues,
    seeded,
    snap,
    subjectById,
} from '@/lib/spread';

export const FREEDOM_SIZES = [5, 10, 25, 50];
export const FREEDOM_STEPS = 5;
export const FREEDOM_STATE_VERSION = 2;
// Concept, regression, and sample SD in the original walkthrough.
const STEPS_FROM_V1 = [0, 4, 2];

export const MAX_VARIANCE_SAMPLES = 1_000_000;
export const MAX_SAMPLE_SIZE = 100;

export interface FreedomState {
    step: number;
    critter: CritterId;
    n: number;
    // The critter whose value the mean forces, when the mean is fixed.
    locked: number;
    // Whether the mean is held in place. A free mean follows every value.
    meanFixed: boolean;
    seed: number;
    values: number[];
    // Each pair on the line step: its horizontal and vertical measures.
    across: number[];
    heights: number[];
    // Whether the least-squares line is held in place. A free line follows the points.
    lineFixed: boolean;
    // The sample of ten on the sample standard deviation step, its seed, the value
    // its mean forces, and whether that mean is held in place.
    sampleSeed: number;
    sample: number[];
    sampleLocked: number;
    sampleMeanFixed: boolean;
    populationMean: number;
    errorSize: number;
    sampleSize: number;
    sampleCount: number;
    correctedSampleCount: number;
}

// Shift the same five observations so that only the sampling error changes.
export function varianceExamples(populationMean: number, errorSize: number) {
    return [-3 * errorSize, -errorSize, 0, errorSize, 3 * errorSize].map((error) => {
        const sampleMean = populationMean + error;
        const observations = [-1, -0.5, 0, 0.5, 1].map((offset) => sampleMean + offset);
        const ss = (center: number) => observations.reduce((sum, x) => sum + (x - center) ** 2, 0);

        const populationSS = ss(populationMean);
        const sampleSS = ss(sampleMean);

        return { observations, sampleMean, error, populationSS, sampleSS, reduction: populationSS - sampleSS };
    });
}

// The subject's first measure, such as a cat's weight.
export const measureOf = (id: CritterId): Critter => critterOf(id, subjectById(id).measures[0].id);

// `n` values drawn from a normal shape. Every value is a whole number of the
// measure's steps, so their mean times n is too, and the forced value lands on
// the same grid as the rest.
export function drawValues(critter: Critter, n: number, seed: number): number[] {
    return randomValues(critter, normalShape(), n, seeded(seed));
}

const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);

// Moves one free value and lets the locked one absorb the change, so the total,
// and with it the mean, stays put. A move that would push the locked value off
// the number line is cut short where the locked value reaches the edge.
export function moveFree(critter: Critter, values: number[], locked: number, index: number, value: number): number[] {
    if (index === locked) return values;
    const [lo, hi] = critter.domain;
    const forced = values[locked] - (value - values[index]);
    const allowed = forced > hi ? value + (forced - hi) : forced < lo ? value - (lo - forced) : value;
    const next = snap(critter, Math.min(hi, Math.max(lo, allowed)));
    const moved = values.map((current, i) => (i === index ? next : current));
    const others = total(moved) - moved[locked];
    moved[locked] = snap(critter, total(values) - others);

    return moved;
}

// Sets a new mean by moving only the locked value. The mean snaps to the grid
// its values allow (the measure's step over n), and stops where the locked value
// would leave the number line.
export function setMean(critter: Critter, values: number[], locked: number, mean: number): number[] {
    const n = values.length;
    const [lo, hi] = critter.domain;
    const others = total(values) - values[locked];
    const grain = critter.step / n;
    const bounded = Math.min((others + hi) / n, Math.max((others + lo) / n, mean));
    const snapped = Math.round(bounded / grain) * grain;
    const moved = [...values];
    moved[locked] = snap(critter, n * snapped - others);

    return moved;
}

export function defaultFreedomState(): FreedomState {
    const critter: CritterId = 'cats';
    const n = 10;
    const seed = 7;

    return {
        step: 0,
        critter,
        n,
        locked: n - 1,
        meanFixed: true,
        seed,
        values: drawValues(measureOf(critter), n, seed),
        across: drawPairs(critter, n, seed).map((pair) => pair.x),
        heights: drawPairs(critter, n, seed).map((pair) => pair.y),
        lineFixed: true,
        sampleSeed: 3,
        sample: drawSample(measureOf(critter), 3),
        sampleLocked: SAMPLE_OF - 1,
        sampleMeanFixed: true,
        populationMean: 5,
        errorSize: 1,
        sampleSize: 5,
        sampleCount: 1,
        correctedSampleCount: 1,
    };
}

export function parseFreedomState(saved: unknown): FreedomState {
    const record = typeof saved === 'object' && saved !== null ? (saved as Record<string, unknown>) : {};
    const defaults = defaultFreedomState();
    const number = (value: unknown, fallback: number) =>
        typeof value === 'number' && Number.isFinite(value) ? value : fallback;
    const subject = SUBJECTS.find((candidate) => candidate.id === record.critter) ?? subjectById(defaults.critter);
    const critter = measureOf(subject.id);
    const n = FREEDOM_SIZES.includes(number(record.n, defaults.n)) ? number(record.n, defaults.n) : defaults.n;
    const seed = Math.round(Math.max(0, number(record.seed, defaults.seed)));
    const [lo, hi] = critter.domain;
    const savedValues = Array.isArray(record.values)
        ? record.values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
        : [];
    const values =
        savedValues.length === n
            ? savedValues.map((value) => snap(critter, Math.min(hi, Math.max(lo, value))))
            : drawValues(critter, n, seed);

    const [xAxis, yAxis] = axesOf(subject.id);
    const drawn = drawPairs(subject.id, n, seed);
    const savedSeries = (saved: unknown, axis: Critter, fallback: number[]) => {
        const length = fallback.length;
        const series = Array.isArray(saved)
            ? saved.filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
            : [];

        return series.length === length
            ? series.map((value) => Math.min(axis.domain[1], Math.max(axis.domain[0], value)))
            : fallback;
    };
    const across = savedSeries(
        record.across,
        xAxis,
        drawn.map((pair) => pair.x),
    );
    const heights = savedSeries(
        record.heights,
        yAxis,
        drawn.map((pair) => pair.y),
    );
    const sampleSeed = Math.round(Math.max(0, number(record.sampleSeed, defaults.sampleSeed)));

    const step = Math.round(Math.min(FREEDOM_STEPS - 1, Math.max(0, number(record.step, 0))));
    const count = (value: unknown) => Math.round(Math.min(MAX_VARIANCE_SAMPLES, Math.max(1, number(value, 1))));
    const legacy = record.version === 1 || record.version === undefined;
    return {
        step: legacy ? (STEPS_FROM_V1[step] ?? 0) : step,
        populationMean: Math.round(Math.min(15, Math.max(3, number(record.populationMean, defaults.populationMean)))),
        errorSize: Math.round(2 * Math.min(2, Math.max(0, number(record.errorSize, defaults.errorSize)))) / 2,
        sampleSize: Math.round(Math.min(MAX_SAMPLE_SIZE, Math.max(2, number(record.sampleSize, defaults.sampleSize)))),
        sampleCount: count(record.sampleCount),
        // Older explorations advanced both plots together.
        correctedSampleCount: count(record.correctedSampleCount ?? record.sampleCount),
        critter: subject.id,
        n,
        locked: Math.round(Math.min(n - 1, Math.max(0, number(record.locked, n - 1)))),
        meanFixed: record.meanFixed !== false && record.meanFixed !== 0,
        seed,
        values,
        across,
        heights,
        lineFixed: record.lineFixed !== false && record.lineFixed !== 0,
        sampleSeed,
        sample: savedSeries(record.sample, critter, drawSample(critter, sampleSeed)),
        sampleLocked: Math.round(Math.min(SAMPLE_OF - 1, Math.max(0, number(record.sampleLocked, SAMPLE_OF - 1)))),
        sampleMeanFixed: record.sampleMeanFixed !== false && record.sampleMeanFixed !== 0,
    };
}

export function serializeFreedomState(state: FreedomState): Record<string, string | number | number[]> {
    return {
        version: FREEDOM_STATE_VERSION,
        ...state,
        meanFixed: state.meanFixed ? 1 : 0,
        lineFixed: state.lineFixed ? 1 : 0,
        sampleMeanFixed: state.sampleMeanFixed ? 1 : 0,
    };
}

type Pair = { x: number; y: number };

// Pairs scattered around a rising line, as on the covariance page.
export function drawPairs(critter: CritterId, n: number, seed: number): Pair[] {
    return pairsOf({ step: 0, critter, n, left: 0.25, right: 0.75, scatter: 0.12, seed });
}

// The least-squares line through the pairs.
export function fitLine(pairs: Pair[]): { intercept: number; slope: number } {
    const n = pairs.length;
    const mx = pairs.reduce((sum, pair) => sum + pair.x, 0) / n;
    const my = pairs.reduce((sum, pair) => sum + pair.y, 0) / n;
    const sxy = pairs.reduce((sum, pair) => sum + (pair.x - mx) * (pair.y - my), 0);
    const sxx = pairs.reduce((sum, pair) => sum + (pair.x - mx) ** 2, 0);
    const slope = sxx > 0 ? sxy / sxx : 0;

    return { intercept: my - slope * mx, slope };
}

// The two points a fitted line pins down: the leftmost and rightmost, whose
// horizontal positions always differ.
export function lockedPair(pairs: Pair[]): [number, number] {
    const order = pairs.map((pair, i) => [pair.x, i] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);

    return [order[0][1], order[order.length - 1][1]];
}

// Moves one free point up or down while the fitted line stays put. A least-squares
// line leaves residuals that sum to zero and are uncorrelated with x, so the two
// locked points take whatever residuals restore both sums. A move that would push
// a locked point off the plot is refused.
export function moveOnLine(critter: CritterId, pairs: Pair[], index: number, y: number): Pair[] {
    const [a, b] = lockedPair(pairs);
    if (index === a || index === b) return pairs;
    const { intercept, slope } = fitLine(pairs);
    const moved = pairs.map((pair, i) => (i === index ? { ...pair, y } : pair));
    const residual = (pair: Pair) => pair.y - (intercept + slope * pair.x);

    let sum = 0;
    let weighted = 0;
    moved.forEach((pair, i) => {
        if (i === a || i === b) return;
        sum += residual(pair);
        weighted += pair.x * residual(pair);
    });
    const xa = moved[a].x;
    const xb = moved[b].x;
    const eb = (xa * sum - weighted) / (xb - xa);
    const ea = -sum - eb;
    moved[a] = { ...moved[a], y: intercept + slope * xa + ea };
    moved[b] = { ...moved[b], y: intercept + slope * xb + eb };

    const [, yAxis] = axesOf(critter);
    const [lo, hi] = yAxis.domain;
    const inside = (pair: Pair) => pair.y >= lo && pair.y <= hi;

    return inside(moved[a]) && inside(moved[b]) ? moved : pairs;
}

// The population on the sample standard deviation step: normal, centered on the measure's
// range, with an SD of an eighth of it.
export function populationOf(critter: Critter): { mean: number; sd: number } {
    const [lo, hi] = critter.domain;

    return { mean: (lo + hi) / 2, sd: (hi - lo) / 8 };
}

// The sample on the sample standard deviation step always has ten values.
export const SAMPLE_OF = 10;

// A random sample of `SAMPLE_OF` values from the population, on the measure's grid.
export function drawSample(critter: Critter, seed: number): number[] {
    const { mean, sd } = populationOf(critter);
    const random = seeded(seed + 501);
    const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

    return Array.from({ length: SAMPLE_OF }, () => snap(critter, mean + sd * normal()));
}
