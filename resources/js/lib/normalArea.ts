import { MEAN, SD, X, snap } from './normalCurve';
import { DistKind, type Stats } from './stats';

export const percentages = [50, 75, 90, 95, 99];
export const distances = [1, 2, 3];
export const initialArea = { mean: 0, sd: 1, middle: 0, lower: -1, upper: 1, cdfCutoff: 1 };
export type AreaState = typeof initialArea;

export function areaState(saved: unknown): AreaState {
    if (!saved || typeof saved !== 'object') return initialArea;
    const state = { ...initialArea };
    for (const key of Object.keys(state) as (keyof AreaState)[]) {
        const value = (saved as Record<string, unknown>)[key];
        if (typeof value === 'number' && Number.isFinite(value)) state[key] = value;
    }
    state.mean = snap(state.mean, MEAN);
    state.sd = snap(state.sd, SD);
    if (!percentages.includes(state.middle)) state.middle = 0;
    const min = MEAN.min - 4 * SD.max;
    const max = MEAN.max + 4 * SD.max;
    state.lower = Math.min(max, Math.max(min, state.lower));
    state.upper = Math.min(max, Math.max(min, state.upper));
    state.cdfCutoff = Math.min(max, Math.max(min, state.cdfCutoff));
    if (state.lower > state.upper) [state.lower, state.upper] = [state.upper, state.lower];
    return state;
}

export function areaRange({ mean, sd }: AreaState) {
    return { min: Math.min(-4, Math.floor(mean - 4 * sd)), max: Math.max(4, Math.ceil(mean + 4 * sd)), step: X.step };
}

export function centralNormalCutoff(stats: Stats, percent: number) {
    return stats.quantile_grid(DistKind.Normal, [0, 1], [(1 + percent / 100) / 2])[0];
}

export function selectedArea(stats: Stats, state: AreaState) {
    const { mean, sd, middle } = state;
    let { lower, upper } = state;
    if (middle) {
        const z = centralNormalCutoff(stats, middle);
        lower = mean - sd * z;
        upper = mean + sd * z;
    }
    const percent = intervalPercent(stats, mean, sd, lower, upper);
    const result = formatArea(percent, lower === upper);
    return { lower, upper, result };
}

export function formatArea(percent: number, empty: boolean) {
    return empty ? '0%' : percent < 0.01 ? '<0.01%' : percent > 99.99 ? '>99.99%' : percent.toFixed(2) + '%';
}

export function intervalPercent(stats: Stats, mean: number, sd: number, lower: number, upper: number) {
    const a = (lower - mean) / sd;
    const b = (upper - mean) / sd;
    // Reflect the right tail to avoid subtracting two CDFs rounded to one.
    const [lo, hi] = stats.normal_cdf_grid(a > 0 ? [-b, -a] : [a, b]);
    return (hi - lo) * 100;
}
