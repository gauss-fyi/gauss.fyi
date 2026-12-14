import { snap } from './normalCurve';

export const DF = { min: 1, max: 200, step: 1 };
export const POINT = { min: -5, max: 5, step: 0.05 };
export const SAMPLE_SIZE = { min: 2, max: 100, step: 1 };
export const TRIAL_SIZE = { ...SAMPLE_SIZE, step: 2 };
export const TRIAL_SD = { min: 1, max: 30, step: 1 };
export const MAX_SAMPLES = 50_000;
export const MAX_TRIALS = 1_000_000;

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
    patients: 20,
    trials: 10_000,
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
        patients: TRIAL_SIZE,
        trials: { min: 1, max: MAX_TRIALS, step: 1 },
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
    if (inference && 'trials' in saved && 'n' in saved && !('patients' in saved)) {
        state.patients = snap(state.n, TRIAL_SIZE);
    }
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
}

export const VISIBLE_TRIALS = 8;
const TRIAL_BINS = 33;

// The worker returns the mean and sample variance of standard normal draws.
// Under the null, both tests use the same zero-centered draws and estimated SE.
export function compareTrials(rows: Float64Array, count: number, n: number, sd: number, cutoffs: number[]) {
    const methods = cutoffs.map((cutoff) => ({
        cutoff,
        errors: 0,
        intervals: [] as TrialInterval[],
        misses: new Uint32Array(TRIAL_BINS),
    }));
    const totals = new Uint32Array(TRIAL_BINS);
    // Keep both panels on the same scale throughout playback, including rare draws in the end bins.
    const span = (4 * sd) / Math.sqrt(n);
    for (let i = 0; i < count; i++) {
        const mean = sd * rows[2 * i];
        const se = sd * Math.sqrt(rows[2 * i + 1] / n);
        const bin = Math.max(0, Math.min(TRIAL_BINS - 1, Math.floor((0.5 + mean / (2 * span)) * TRIAL_BINS)));
        totals[bin]++;
        for (const method of methods) {
            const half = method.cutoff * se;
            const rejects = Math.abs(mean) > half;
            if (rejects) {
                method.errors++;
                method.misses[bin]++;
            }
            if (i >= count - VISIBLE_TRIALS) {
                method.intervals.push({ number: i + 1, mean, half, rejects });
            }
        }
    }
    return { methods, span, totals };
}
