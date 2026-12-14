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

export const VISIBLE_TRIALS = 4;

function trialStatistic(rows: Float64Array, i: number, n: number) {
    const mean = rows[2 * i];
    const se = Math.sqrt(rows[2 * i + 1] / n);
    return se === 0 && mean === 0 ? 0 : mean / se;
}

type TrialCounts = { count: number; methods: { cutoff: number; errors: number }[] };

// The worker appends trials for the same seed and sample size. Count only
// new decisions, but always show the most recent intervals, even after Reset.
export function compareTrials(
    rows: Float64Array,
    count: number,
    n: number,
    sd: number,
    cutoffs: number[],
    previous?: TrialCounts,
) {
    const extend =
        previous && previous.count <= count && cutoffs.every((cutoff, i) => previous.methods[i]?.cutoff === cutoff);
    const start = extend ? previous.count : 0;
    const methods = cutoffs.map((cutoff, i) => ({
        cutoff,
        errors: extend ? previous.methods[i].errors : 0,
        intervals: [] as TrialInterval[],
    }));
    const firstVisible = Math.max(0, count - VISIBLE_TRIALS);
    for (let i = Math.min(start, firstVisible); i < count; i++) {
        const statistic = trialStatistic(rows, i, n);
        for (const method of methods) {
            const rejects = Math.abs(statistic) > method.cutoff;
            if (i >= start && rejects) method.errors++;
            if (i >= firstVisible) {
                method.intervals.push({
                    number: i + 1,
                    mean: sd * rows[2 * i],
                    half: method.cutoff * sd * Math.sqrt(rows[2 * i + 1] / n),
                    statistic,
                    rejects,
                });
            }
        }
    }
    return { methods, span: (4 * sd) / Math.sqrt(n), count };
}
