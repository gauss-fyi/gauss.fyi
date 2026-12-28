import { bisectRight } from 'd3-array';
import { parseSeed } from './examples';
import { seeded } from './spread';
import { catPopulation, KM, villageMoments } from './catSampling';

export const normalPopulation = { mean: 50, sd: 12.5 };
export const sampleCounts = [1000, 10_000, 100_000];

export const lotteryYears = [1, 5, 10, 20, 40, 80];
export const lotteryPeople = [...sampleCounts, 1_000_000];
export const lotteryChances = [0.00005, 0.0001, 0.0005, 0.001, 0.005];
export const prize = 1_000_000;

export function lotteryEarnings(years: number, people: number, seed: number, dailyWinChance = lotteryChances[0]) {
    const days = years * 365;
    const expectedWins = days * dailyWinChance;
    const sd = Math.sqrt(expectedWins * (1 - dailyWinChance));
    const perWin = prize / days;
    // Invert the binomial CDF once per person. Building it by recurrence avoids
    // simulating tens of billions of individual daily entries.
    let probability = (1 - dailyWinChance) ** days;
    const cumulative = [probability];
    for (let k = 1; k <= days; k++) {
        probability *= ((days - k + 1) / k) * (dailyWinChance / (1 - dailyWinChance));
        const next = cumulative[k - 1] + probability;
        if (next === cumulative[k - 1] || next >= 1) break;
        cumulative.push(next);
    }
    const random = seeded(seed);
    const frequencies = Array<number>(cumulative.length + 1).fill(0);
    let totalWins = 0;
    for (let i = 0; i < people; i++) {
        const wins = bisectRight(cumulative, random());
        frequencies[wins]++;
        totalWins += wins;
    }
    frequencies.length = frequencies.findLastIndex((n) => n > 0) + 1;
    const scores = Float64Array.from(frequencies, (_, k) => (k - expectedWins) / sd);
    const average = (totalWins * perWin) / people;
    return { days, perWin, frequencies, scores, expectedWins, sd, average };
}

export const homeShares = [0, 10, 25, 50, 75];

// Use the same quarter-kilometer grid as the village so a zero is a point mass.
export function commutePopulation(homePercent: number) {
    const positive = Array.from({ length: 40 }, (_, i) => {
        const km = (i + 1) * KM;
        return km ** 2 * Math.exp(-km / 0.75);
    });
    const total = positive.reduce((sum, w) => sum + w, 0);
    const weights = [(total * homePercent) / (100 - homePercent), ...positive];
    const peak = Math.max(...weights);
    return { weights, heights: weights.map((w) => w / peak), ...catPopulation(weights).moments };
}

export function sampleCount(value: unknown, fallback = 10_000) {
    return sampleCounts.find((n) => n === value) ?? fallback;
}

export const sizes = {
    village: [5, 10, 20, 50, 100, 500, 1000],
    rare: [30, 100, 1000, 5000, 10000, 50000],
    cauchy: [1, 5, 10, 100, 1000, 10000],
    schools: [5, 10, 20, 50, 100],
    students: [1, 5, 10, 20, 40, 100],
    correlation: [0, 0.05, 0.2, 0.5],
};

export function caseState(saved: unknown) {
    const s = (saved ?? {}) as Record<string, unknown>;
    const choice = (key: keyof typeof sizes, fallback: number) => sizes[key].find((n) => n === s[key]) ?? fallback;
    return {
        step: s.step === 1 || s.step === 2 ? s.step : 0,
        village: choice('village', 5),
        villageCount: sampleCount(s.villageCount, 100_000),
        villageSeed: s.villageSeed == null ? null : parseSeed(s.villageSeed),
        estimated: s.estimated === true,
        rare: choice('rare', 1000),
        rareCount: sampleCount(s.rareCount),
        rareSeed: parseSeed(s.rareSeed),
        cauchy: choice('cauchy', 1),
        schools: choice('schools', 10),
        students: choice('students', 20),
        correlation: choice('correlation', 0.2),
        adjusted: s.adjusted === true,
    };
}

export function compareStandardErrors(pairs: Float64Array, n: number, mean: number, sd: number) {
    const count = pairs.length / 2;
    const root = Math.sqrt(n);
    const known = new Float64Array(count);
    const estimated = new Float64Array(count);
    let defined = 0;
    let sum = 0;
    for (let i = 0; i < count; i++) {
        const x = pairs[2 * i];
        const s = pairs[2 * i + 1];
        sum += x;
        known[i] = (x - mean) / (sd / root);
        if (s > 0) estimated[defined++] = (x - mean) / (s / root);
    }
    return { known, estimated: estimated.subarray(0, defined), average: count ? sum / count : null };
}

export function villageScores(samples: Float64Array, n: number, estimated: boolean, critical: number) {
    const { mean, sd } = villageMoments;
    const trueSE = sd / Math.sqrt(n);
    const scores = new Float64Array(samples.length / 2);
    let below = 0;
    let above = 0;
    let used = 0;
    let sum = 0;
    for (let i = 0; i < samples.length; i += 2) {
        sum += samples[i];
        const error = samples[i] - mean;
        const se = estimated ? samples[i + 1] : trueSE;
        // A zero-width interval can miss the mean even though its t statistic is undefined.
        if (error < -critical * se) below++;
        if (error > critical * se) above++;
        if (se > 0) scores[used++] = error / se;
    }
    return {
        values: scores.subarray(0, used),
        below,
        above,
        average: samples.length ? sum / (samples.length / 2) : null,
    };
}

export const eventProbability = 0.001;
export function eventCounts(n: number, seed: number, count: number) {
    const random = seeded(seed);
    const logFailure = Math.log1p(-eventProbability);
    return Float64Array.from({ length: count }, () => {
        // Geometric waiting times skip runs of failures in the Bernoulli sequence.
        let events = 0;
        let trial = 0;
        for (;;) {
            trial += 1 + Math.floor(Math.log1p(-random()) / logFailure);
            if (trial > n) return events;
            events++;
        }
    });
}

// Standardized means of n independent uniform draws. For large n, invert their
// distribution numerically, without using the normal curve we're comparing to.
// A centered uniform contribution has characteristic function sinc(t √(3/n)).
// The sum has its nth power, which gives the Fourier coefficients of the density.
export function uniformMeanQuantile(n: number) {
    if (n < 50) throw new RangeError('Use direct uniform draws for samples smaller than 50.');
    const halfPeriod = 12;
    const resolution = 1024;
    const coefficients = Array.from({ length: 64 }, (_, i) => {
        const k = i + 1;
        const u = (k * Math.PI * Math.sqrt(3 / n)) / halfPeriod;
        return (Math.sin(u) / u) ** n / (k * Math.PI);
    });
    // Integrate the cosine series on the positive half, using symmetry for
    // the other half. Beyond 8 SD the tail is below the 32-bit RNG resolution.
    const cdf = new Float64Array(8 * resolution + 1);
    cdf[0] = 0.5;
    for (let i = 1; i < cdf.length - 1; i++) {
        const x = i / resolution;
        const angle = (Math.PI * x) / halfPeriod;
        let p = 0.5 + x / (2 * halfPeriod);
        for (let j = 0; j < coefficients.length; j++) p += coefficients[j] * Math.sin((j + 1) * angle);
        cdf[i] = Math.min(1, Math.max(cdf[i - 1], p));
    }
    cdf[cdf.length - 1] = 1;

    return (u: number) => {
        const p = Math.max(u, 1 - u);
        const hi = bisectRight(cdf, p);
        const fraction = (p - cdf[hi - 1]) / (cdf[hi] - cdf[hi - 1]);
        return ((u < 0.5 ? -1 : 1) * (hi - 1 + fraction)) / resolution;
    };
}

export function uniformMeanSampler(n: number, seed: number, start: number) {
    const random = seeded(seed, start);
    const quantile = uniformMeanQuantile(n);
    return (count: number) => {
        const values = new Float64Array(count);
        // Draw from the open interval (0, 1) at the midpoint of each RNG cell.
        for (let i = 0; i < count; i++) values[i] = quantile(random() + 0.5 / 2 ** 32);
        return values;
    };
}

// Box–Muller pairs let the normal preset sample an unbounded population even at n = 1.
export function normalScores(n: number, seed: number, start: number, count: number) {
    const random = seeded(seed, start * 2 * Math.ceil(n / 2));
    const root = Math.sqrt(n);
    return Float64Array.from({ length: count }, () => {
        let sum = 0;
        for (let i = 0; i < n; i += 2) {
            const radius = Math.sqrt(-2 * Math.log1p(-random()));
            const angle = 2 * Math.PI * random();
            sum += radius * Math.cos(angle);
            if (i + 1 < n) sum += radius * Math.sin(angle);
        }
        return sum / root;
    });
}

export function cauchyMeans(n: number, seed: number, start: number, count: number) {
    const random = seeded(seed, start * n);
    const means = new Float64Array(count);
    for (let i = 0; i < count; i++) {
        let sum = 0;
        for (let j = 0; j < n; j++) {
            // Use the midpoint of each 32-bit probability interval to avoid the poles.
            sum += Math.tan(Math.PI * (random() + 2 ** -33 - 0.5));
        }
        means[i] = sum / n;
    }
    return means;
}

export function schoolMeans(groups: number, students: number, rho: number, seed: number, count: number) {
    const random = seeded(seed);
    const schoolSD = Math.sqrt(rho);
    // The average individual effect within a school is itself normal.
    const withinSD = Math.sqrt((1 - rho) / students);
    const means = new Float64Array(count);
    let sum = 0;
    let squares = 0;
    for (let i = 0; i < count; i++) {
        let total = 0;
        for (let j = 0; j < groups; j++) {
            const radius = Math.sqrt(-2 * Math.log1p(-random()));
            const angle = 2 * Math.PI * random();
            total += radius * (schoolSD * Math.cos(angle) + withinSD * Math.sin(angle));
        }
        const mean = total / groups;
        means[i] = mean;
        sum += mean;
        squares += mean * mean;
    }
    return {
        means,
        observed: Math.sqrt((squares - (sum * sum) / count) / (count - 1)),
        independent: 1 / Math.sqrt(groups * students),
        actual: Math.sqrt((rho + (1 - rho) / students) / groups),
    };
}
