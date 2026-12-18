import type { Stats } from './stats';

export const significanceLevels = ['0.10', '0.05', '0.01', '0.001'];

export function significanceLevel(value: unknown) {
    return significanceLevels.find((level) => level === value) ?? '0.05';
}

export type Alternative = 'less' | 'two-sided' | 'greater';

export function alternative(value: unknown): Alternative {
    return value === 'less' || value === 'greater' ? value : 'two-sided';
}

export function simulatedTails(values: Float64Array, mean: number, observed: number, side: Alternative = 'two-sided') {
    const difference = Math.abs(observed - mean);
    const lower = mean - difference;
    const upper = mean + difference;
    // Include ties even if reflecting the observed mean across the null changes the last bit.
    const tolerance = Number.EPSILON * 8 * Math.max(1, Math.abs(mean), Math.abs(observed));
    const tails = values.filter((value) => {
        if (side === 'less') return value <= observed + tolerance;
        if (side === 'greater') return value >= observed - tolerance;
        return value <= lower + tolerance || value >= upper - tolerance;
    });
    return { lower, upper, tails };
}

export function twoSidedMeanTest(stats: Stats, mean: number, se: number, n: number, nullMean: number) {
    if (!se) return undefined;
    const t = (mean - nullMean) / se;
    // The smaller tail avoids subtracting a probability near one from one.
    const p = Math.min(1, 2 * stats.t_cdf_grid(n - 1, [-Math.abs(t)])[0]);
    return { t, p };
}
