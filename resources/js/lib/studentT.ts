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
    statistic: number;
    rejects: boolean;
}

export const VISIBLE_TRIALS = 8;

// Center one bin at zero. Adjust the bin width so each cutoff falls exactly
// halfway between the last non-rejecting bin and the first rejecting bin.
function trialHistogram(cutoff: number, range: number) {
    const inside = Math.floor((20 * cutoff) / range);
    const width = cutoff / (inside + 0.5);
    const center = Math.max(inside + 1, Math.floor(range / width - 0.5));
    return { inside, width, center, counts: new Uint32Array(2 * center + 1) };
}

// Both methods estimate the SE from the same trial. Only the critical value changes.
export function compareTrials(rows: Float64Array, count: number, n: number, sd: number, cutoffs: number[]) {
    const range = Math.max(4, Math.ceil(1.25 * Math.max(...cutoffs)));
    const methods = cutoffs.map((cutoff) => ({
        cutoff,
        errors: 0,
        intervals: [] as TrialInterval[],
        histogram: trialHistogram(cutoff, range),
    }));
    const span = (4 * sd) / Math.sqrt(n);
    for (let i = 0; i < count; i++) {
        const sampleMean = rows[2 * i];
        const se = Math.sqrt(rows[2 * i + 1] / n);
        const statistic = se === 0 && sampleMean === 0 ? 0 : sampleMean / se;
        const magnitude = Math.abs(statistic);
        for (const method of methods) {
            const rejects = magnitude > method.cutoff;
            if (rejects) method.errors++;
            const { inside, width, center, counts } = method.histogram;
            // Use the actual decision even for ties and floating-point neighbors of a cutoff.
            const offset = Math.round(magnitude / width);
            const distance = rejects ? Math.min(center, Math.max(inside + 1, offset)) : Math.min(inside, offset);
            counts[statistic < 0 ? center - distance : center + distance]++;
            if (i >= count - VISIBLE_TRIALS) {
                method.intervals.push({
                    number: i + 1,
                    mean: sd * sampleMean,
                    half: method.cutoff * se * sd,
                    statistic,
                    rejects,
                });
            }
        }
    }
    return { methods, span, range };
}
