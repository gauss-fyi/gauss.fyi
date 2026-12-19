import { percentages } from './normalArea';
import { snap } from './normalCurve';
import { alternative, type Alternative } from './pValues';
import { DistKind, type Stats } from './stats';

// DotPile uses the location and scale to position the curve and its guides.
export function studentCurve(stats: Stats, df: number, center = 0, scale = 1, edge = 4) {
    const scores = Float64Array.from({ length: 401 }, (_, i) => (edge * (i - 200)) / 200);
    const xs = scores.map((score) => center + score * scale);
    const density = stats.pdf_grid(DistKind.StudentT, [df], scores).map((value) => value / scale);
    return { mean: center, sd: scale, xs, density };
}

export function studentMeanInterval(stats: Stats, mean: number, se: number, n: number, level: number) {
    const df = n - 1;
    const critical = stats.quantile_grid(DistKind.StudentT, [df], [(1 + level / 100) / 2])[0];
    const margin = critical * se;
    return { df, level, mean, se, critical, margin, lower: mean - margin, upper: mean + margin };
}

export const DF = { min: 1, max: 200, step: 1 };
export const TAIL_AREAS = [0.5, 0.2, 0.1, 0.05, 0.025, 0.01, 0.001];
export const POINT = { min: -5, max: 5, step: 0.05 };
export const SAMPLE_SIZE = { min: 2, max: 100, step: 1 };
export const VILLAGE_SAMPLE_SIZE = 20;
export const VILLAGE_SIZES = [5, 10, 20, 50, 100, 1000];
export const CUTOFF_DRAWS = 10_000;
export const VILLAGE_DRAWS = 1_000_000;
export const TRIAL_SIZE = { min: 4, max: 10_000, step: 2 };
export const MAX_SAMPLES = 50_000;
export const MAX_TRIALS = 1_000_000;

export const studentDefaults = {
    step: 0,
    df: 4,
    middle: 0,
    lower: -1,
    upper: 1,
    x: 2,
    distance: 3,
    normalized: 0,
    cutoff: 1.96,
    location: 2,
    n: 5,
    count: 0,
    villageDraws: 0,
    criticalN: VILLAGE_SAMPLE_SIZE,
    criticalSeed: 0,
    tailArea: 0.05,
    side: 'two-sided' as Alternative,
    students: 10,
    trials: 0,
    seed: 42,
    statistic: 1,
    corrected: 0,
};
export type StudentState = typeof studentDefaults;
export interface StudentProps {
    state: StudentState;
    update: (change: Partial<StudentState>) => void;
}

export function parseStudentState(saved: unknown, inference: boolean, draft = false): StudentState {
    const state = { ...studentDefaults };
    if (draft) {
        state.statistic = 2;
        state.n = VILLAGE_SAMPLE_SIZE;
        state.df = state.n - 1;
    }
    if (!saved || typeof saved !== 'object') return state;
    const toggle = { min: 0, max: 1, step: 1 };
    const bounds = {
        step: { ...toggle, max: draft ? 2 : inference ? 5 : 6 },
        df: DF,
        middle: { min: 0, max: 99, step: 1 },
        lower: { min: -64, max: 64, step: 0.01 },
        upper: { min: -64, max: 64, step: 0.01 },
        x: POINT,
        distance: { ...POINT, min: 0 },
        normalized: toggle,
        cutoff: { min: 0, max: 4, step: 0.01 },
        location: { ...POINT, min: -3, max: 3 },
        n: draft ? { ...SAMPLE_SIZE, max: 1000 } : SAMPLE_SIZE,
        count: { min: 0, max: draft ? VILLAGE_DRAWS : MAX_SAMPLES, step: 1 },
        villageDraws: { min: 0, max: VILLAGE_DRAWS, step: 1 },
        criticalN: { ...SAMPLE_SIZE, max: 1000 },
        criticalSeed: { min: 0, max: 0xffffffff, step: 1 },
        students: TRIAL_SIZE,
        trials: { min: 0, max: MAX_TRIALS, step: 1 },
        seed: { min: 0, max: 0xffffffff, step: 1 },
        statistic: draft ? { ...toggle, max: 2 } : toggle,
        corrected: draft ? { ...toggle, step: 0.01 } : toggle,
    };
    for (const k of Object.keys(bounds) as (keyof typeof bounds)[]) {
        const value = (saved as Record<string, unknown>)[k];
        if (typeof value === 'number' && Number.isFinite(value)) state[k] = snap(value, bounds[k]);
    }
    state.side = alternative('side' in saved ? saved.side : undefined);
    const p = (saved as Record<string, unknown>).tailArea;
    if (typeof p === 'number' && TAIL_AREAS.includes(p)) state.tailArea = p;
    if (!percentages.includes(state.middle)) state.middle = 0;
    if (state.lower > state.upper) [state.lower, state.upper] = [state.upper, state.lower];
    if (draft) {
        // Older shared comparisons used the same sample size on both pages.
        if (state.step === 2 && !('criticalN' in saved)) state.criticalN = state.n;
        return state;
    }
    // Older shared links predate the opening clinical trial.
    if (inference && 'step' in saved && !('trials' in saved)) state.step = Math.min(5, state.step + 1);
    if (inference && !('students' in saved)) {
        if ('patients' in saved && typeof saved.patients === 'number' && Number.isFinite(saved.patients)) {
            state.students = snap(saved.patients, TRIAL_SIZE);
        } else if ('trials' in saved && 'n' in saved) {
            state.students = snap(state.n, TRIAL_SIZE);
        }
    }
    return state;
}

export const formatCutoff = (v: number, side?: Alternative) =>
    (side === 'two-sided' ? '±' : '') + v.toFixed(3).replace('-0.000', '0.000').replace('-', '−');

// The worker returns (mean, sample variance) pairs from the standardized village.
export function simulatedCutoffs(pairs: Float64Array, n: number, side: Alternative = 'two-sided') {
    const scores = Float64Array.from(
        { length: pairs.length / 2 },
        (_, i) => pairs[2 * i] * Math.sqrt(n / pairs[2 * i + 1]),
    );
    // Keep the original sample index so each cutoff can show an actual sample's SD.
    const values = side === 'two-sided' ? scores.map(Math.abs) : scores;
    const order = Uint32Array.from(values, (_, i) => i).sort((a, b) => values[a] - values[b]);
    const ratios: number[] = [];
    const cutoffs = TAIL_AREAS.map((p) => {
        const count = Math.round(order.length * p);
        const rank = side === 'less' ? count : order.length - count;
        const firstInTail = order[side === 'less' ? rank - 1 : rank];
        // The standardized population has SD 1, so its sample SD is s / σ.
        ratios.push(1 / Math.sqrt(pairs[2 * firstInTail + 1]));
        return (values[order[rank - 1]] + values[order[rank]]) / 2;
    });
    return { scores, cutoffs, ratios };
}

export function villageRejections(scores: Float64Array, count: number, normalCut: number, tCut: number) {
    let normal = 0;
    let student = 0;
    for (let i = 0; i < count; i++) {
        const magnitude = Math.abs(scores[i]);
        if (magnitude > normalCut) normal++;
        if (magnitude > tCut) student++;
    }
    return [normal, student];
}

export function summarizeSamples(rows: Float64Array, count: number, n: number, normalCut: number, tCut: number) {
    const variance = new Float64Array(count);
    const z = new Float64Array(count);
    const t = new Float64Array(count);
    let sum = 0,
        absError = 0,
        known = 0,
        plugIn = 0,
        corrected = 0,
        zAbove = 0,
        tAboveNormal = 0,
        tAboveCritical = 0;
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
        if (z[i] > normalCut) zAbove++;
        if (t[i] > normalCut) tAboveNormal++;
        if (t[i] > tCut) tAboveCritical++;
    }
    return {
        variance,
        z,
        t,
        average: count ? sum / count : null,
        absolute: count ? absError / count : null,
        known,
        plugIn,
        corrected,
        zAbove,
        tAboveNormal,
        tAboveCritical,
    };
}

export const WHISKER_MEAN = 7;
export const WHISKER_SD = 1;

export function whiskerIntervals(
    samples: ReturnType<typeof summarizeSamples>,
    n: number,
    cutoff: number,
    disagreements?: [number, number],
) {
    const se = WHISKER_SD / Math.sqrt(n);
    const intervals = [];
    for (let i = samples.z.length - 1; i >= 0 && intervals.length < 8; i--) {
        const score = Math.abs(samples.t[i]);
        if (disagreements && (score <= disagreements[0] || score > disagreements[1])) continue;
        const center = WHISKER_MEAN + se * samples.z[i];
        const half = cutoff * se * Math.sqrt(samples.variance[i]);
        intervals.push({ number: i + 1, center, half, misses: score > cutoff });
    }
    return intervals;
}

const SCORE_MEAN = 85;
const SCORE_SD = 5;

export type TrialScenario = 'school' | 'drug';
type TrialMethod = { cutoff: number; errors: number; belowZero: number };

// Each experiment contributes two (standardized mean, sample variance) pairs.
function trialStatistic(rows: Float64Array, index: number, n: number) {
    const j = 4 * index;
    const difference = rows[j] - rows[j + 2];
    const pooled = (rows[j + 1] + rows[j + 3]) / 2;
    const se = Math.sqrt(pooled * (4 / n));
    const statistic = se === 0 && difference === 0 ? 0 : difference / se;
    return { difference, se, statistic };
}

// Read only the visible experiments from the worker's buffer, even for a million draws.
export function trialAt(rows: Float64Array, number: number, n: number, methods: TrialMethod[]) {
    const j = 4 * (number - 1);
    const { difference, se, statistic } = trialStatistic(rows, number - 1, n);
    return {
        number,
        n,
        newMean: SCORE_MEAN + SCORE_SD * rows[j],
        existingMean: SCORE_MEAN + SCORE_SD * rows[j + 2],
        newSd: SCORE_SD * Math.sqrt(rows[j + 1]),
        existingSd: SCORE_SD * Math.sqrt(rows[j + 3]),
        mean: SCORE_SD * difference,
        standardError: SCORE_SD * se,
        statistic,
        intervals: methods.map(({ cutoff }) => ({
            cutoff,
            half: cutoff * SCORE_SD * se,
            rejects: Math.abs(statistic) > cutoff,
        })),
    };
}

type TrialCounts = { count: number; methods: TrialMethod[]; span: number };

// For a fixed seed and sample size the worker appends draws. Count only new decisions.
export function compareTrials(rows: Float64Array, count: number, n: number, cutoffs: number[], previous?: TrialCounts) {
    const extend =
        previous && previous.count <= count && cutoffs.every((cutoff, i) => previous.methods[i]?.cutoff === cutoff);
    const start = extend ? previous.count : 0;
    const methods = cutoffs.map((cutoff, i) => ({
        cutoff,
        errors: extend ? previous.methods[i].errors : 0,
        belowZero: extend ? previous.methods[i].belowZero : 0,
    }));
    const widest = Math.max(...cutoffs);
    const unit = (2 * SCORE_SD) / Math.sqrt(n);
    let span = extend ? previous.span : 4 * unit;
    for (let i = start; i < count; i++) {
        const { difference, se, statistic } = trialStatistic(rows, i, n);
        const extent = SCORE_SD * (Math.abs(difference) + widest * se);
        if (extent > span) span = Math.ceil(extent / unit) * unit;
        for (const method of methods) {
            if (Math.abs(statistic) > method.cutoff) method.errors++;
            if (statistic < -method.cutoff) method.belowZero++;
        }
    }
    return { methods, span, count };
}
