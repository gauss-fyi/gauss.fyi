import { parseSeed } from './examples';
import { seeded } from './spread';
import { villageMoments } from './catSampling';

export const sizes = {
    village: [5, 10, 20, 50, 100, 500],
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
        estimated: s.estimated === true,
        rare: choice('rare', 1000),
        rareSeed: parseSeed(s.rareSeed),
        cauchy: choice('cauchy', 1),
        schools: choice('schools', 10),
        students: choice('students', 20),
        correlation: choice('correlation', 0.2),
        adjusted: s.adjusted === true,
    };
}

export function villageScores(samples: Float64Array, n: number, estimated: boolean, critical: number) {
    const { mean, sd } = villageMoments;
    const trueSE = sd / Math.sqrt(n);
    const scores = new Float64Array(samples.length / 2);
    let below = 0;
    let above = 0;
    let used = 0;
    for (let i = 0; i < samples.length; i += 2) {
        const error = samples[i] - mean;
        const se = estimated ? samples[i + 1] : trueSE;
        // A zero-width interval can miss the mean even though its t statistic is undefined.
        if (error < -critical * se) below++;
        if (error > critical * se) above++;
        if (se > 0) scores[used++] = error / se;
    }
    return { values: scores.subarray(0, used), below, above };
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
