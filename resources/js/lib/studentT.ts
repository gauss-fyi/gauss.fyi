import { snap } from './normalCurve';

export const DF = { min: 1, max: 200, step: 1 };
export const POINT = { min: -5, max: 5, step: 0.05 };
export const SAMPLE_SIZE = { min: 2, max: 100, step: 1 };
export const REDUCTION = { min: 0, max: 20, step: 1 };
export const TRIAL_SD = { min: 1, max: 30, step: 1 };
export const MAX_SAMPLES = 50_000;

export const studentDefaults = {
    step: 0,
    df: 4,
    x: 2,
    distance: 3,
    normalized: 0,
    cutoff: 1.96,
    location: 2,
    n: 5,
    count: 100,
    trials: 10_000,
    reduction: 0,
    trialSd: 10,
    seed: 42,
    statistic: 1,
    corrected: 0,
};
export type StudentState = typeof studentDefaults;
export interface StudentProps {
    state: StudentState;
    update: (change: Partial<StudentState>) => void;
}

export function parseStudentState(saved: unknown, inference: boolean): StudentState {
    const state = { ...studentDefaults };
    if (!saved || typeof saved !== 'object') return state;
    const toggle = { min: 0, max: 1, step: 1 };
    const bounds = {
        step: { ...toggle, max: inference ? 5 : 6 },
        df: DF,
        x: POINT,
        distance: { ...POINT, min: 0 },
        normalized: toggle,
        cutoff: { min: 0, max: 4, step: 0.01 },
        location: { ...POINT, min: -3, max: 3 },
        n: SAMPLE_SIZE,
        count: { min: 1, max: MAX_SAMPLES, step: 1 },
        trials: { min: 1, max: MAX_SAMPLES, step: 1 },
        reduction: REDUCTION,
        trialSd: TRIAL_SD,
        seed: { min: 0, max: 0xffffffff, step: 1 },
        statistic: toggle,
        corrected: toggle,
    };
    for (const k of Object.keys(bounds) as (keyof StudentState)[]) {
        const value = (saved as Record<string, unknown>)[k];
        if (typeof value === 'number' && Number.isFinite(value)) state[k] = snap(value, bounds[k]);
    }
    // Older shared links predate the opening clinical trial.
    if (inference && 'step' in saved && !('trials' in saved)) state.step = Math.min(5, state.step + 1);
    return state;
}

export function summarizeSamples(rows: Float64Array, count: number, n: number, normalCut: number, tCut: number) {
    const variance = new Float64Array(count);
    const z = new Float64Array(count);
    const t = new Float64Array(count);
    let sum = 0,
        absError = 0,
        known = 0,
        plugIn = 0,
        corrected = 0;
    for (let i = 0; i < count; i++) {
        const v = rows[2 * i + 1];
        variance[i] = v;
        sum += v;
        absError += Math.abs(v - 1);
        z[i] = rows[2 * i] * Math.sqrt(n);
        t[i] = z[i] / Math.sqrt(v);
        if (Math.abs(z[i]) <= normalCut) known++;
        if (Math.abs(t[i]) <= normalCut) plugIn++;
        if (Math.abs(t[i]) <= tCut) corrected++;
    }
    return { variance, z, t, average: sum / count, absolute: absError / count, known, plugIn, corrected };
}

export interface TrialInterval {
    number: number;
    mean: number;
    half: number;
    rejects: boolean;
    error: boolean;
}

export const VISIBLE_TRIALS = 16;

// The worker returns the mean and sample variance of standard normal draws.
// Apply the same shift and scale to both tests, changing only the cutoff.
export function compareTrials(
    rows: Float64Array,
    count: number,
    n: number,
    reduction: number,
    sd: number,
    cutoffs: number[],
) {
    const methods = cutoffs.map((cutoff) => ({ cutoff, errors: 0, intervals: [] as TrialInterval[] }));
    let extent = 0;
    for (let i = 0; i < count; i++) {
        const mean = reduction + sd * rows[2 * i];
        const se = sd * Math.sqrt(rows[2 * i + 1] / n);
        for (const method of methods) {
            const half = method.cutoff * se;
            const rejects = Math.abs(mean) > half;
            const error = reduction === 0 ? rejects : !rejects;
            if (error) method.errors++;
            if (i >= count - VISIBLE_TRIALS) {
                method.intervals.push({ number: i + 1, mean, half, rejects, error });
                extent = Math.max(extent, Math.abs(mean) + half);
            }
        }
    }
    return { methods, span: Math.max(5, Math.ceil(extent / 5) * 5) };
}
