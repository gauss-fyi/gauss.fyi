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
    rank: number;
    rejects: boolean;
}

export const VISIBLE_TRIALS = 4;

function trialStatistic(rows: Float64Array, i: number, n: number) {
    const mean = rows[2 * i];
    const se = Math.sqrt(rows[2 * i + 1] / n);
    return se === 0 && mean === 0 ? 0 : mean / se;
}

// The worker appends to the same sequence. Sort just the new batch, then merge
// it into the existing ranking so playback needn't re-sort a million values.
function rankTrials(rows: Float64Array, count: number, n: number, previous?: Float64Array) {
    const prefix = previous && previous.length <= count ? previous : undefined;
    const start = prefix?.length ?? 0;
    if (prefix && start === count) return prefix;
    const batch = new Float64Array(count - start);
    for (let i = start; i < count; i++) batch[i - start] = Math.abs(trialStatistic(rows, i, n));
    batch.sort().reverse();
    if (!prefix) return batch;
    const ranked = new Float64Array(count);
    let i = 0,
        j = 0;
    while (i < prefix.length && j < batch.length) {
        ranked[i + j] = prefix[i] >= batch[j] ? prefix[i++] : batch[j++];
    }
    ranked.set(prefix.subarray(i), i + j);
    ranked.set(batch.subarray(j), i + j);
    return ranked;
}

// A statistic exactly on the cutoff does not reject the null.
function countAbove(ranked: Float64Array, value: number) {
    let lo = 0,
        hi = ranked.length;
    while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (ranked[mid] > value) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}

export function compareTrials(
    rows: Float64Array,
    count: number,
    n: number,
    sd: number,
    cutoffs: number[],
    previous?: Float64Array,
) {
    const ranked = rankTrials(rows, count, n, previous);
    const range = Math.max(4, Math.ceil(1.25 * Math.max(...cutoffs)));
    const methods = cutoffs.map((cutoff) => ({
        cutoff,
        errors: countAbove(ranked, cutoff),
        intervals: [] as TrialInterval[],
    }));
    const span = (4 * sd) / Math.sqrt(n);
    for (let i = Math.max(0, count - VISIBLE_TRIALS); i < count; i++) {
        const mean = sd * rows[2 * i];
        const se = sd * Math.sqrt(rows[2 * i + 1] / n);
        const statistic = trialStatistic(rows, i, n);
        const magnitude = Math.abs(statistic);
        const rank = countAbove(ranked, magnitude) + 1;
        for (const method of methods) {
            method.intervals.push({
                number: i + 1,
                mean,
                half: method.cutoff * se,
                statistic,
                rank,
                rejects: magnitude > method.cutoff,
            });
        }
    }
    return { methods, span, range, ranked };
}
