import { axesOf, covarianceOf, meanOf } from './covariance';
import { snap } from './spread';

type Pair = { x: number; y: number };

export type CorrelationState = { step: number; pairs: Pair[]; curved: boolean };

const positive = [11, 14, 12, 16, 13, 18, 15, 19, 17];
const line = [11, 12, 13, 14, 15, 16, 17, 18, 19];
const paired = (sleep: number[]) => sleep.map((y, i) => ({ x: 3 + i / 2, y }));

// These two permutations have the same marginal distributions and exactly zero covariance.
export const scattered = paired([13, 19, 11.5, 15.5, 11, 13, 19, 11.5, 15.5]);
export const curved = paired([19, 15.5, 13, 11.5, 11, 11.5, 13, 15.5, 19]);
export const patterns = [
    { label: 'Positive', pairs: paired(positive) },
    { label: 'Negative', pairs: paired([...positive].reverse()) },
    { label: 'Zero', pairs: scattered },
    { label: '−1', pairs: paired([...line].reverse()) },
    { label: '+1', pairs: paired(line) },
];

function sd(values: number[]) {
    if (values.every((v) => v === values[0])) return 0;
    const mean = meanOf(values);
    return Math.sqrt(meanOf(values.map((v) => (v - mean) ** 2)));
}

export function correlationStats(pairs: Pair[]) {
    const sdx = sd(pairs.map(({ x }) => x));
    const sdy = sd(pairs.map(({ y }) => y));
    if (!sdx || !sdy) return { sdx, sdy, covariance: 0, r: null };
    const covariance = covarianceOf(pairs);
    const ratio = covariance / (sdx * sdy);
    // Unit conversion can move exact zeros and perfect correlations by a few ulps.
    const r = Math.abs(ratio) < 1e-12 ? 0 : Math.abs(ratio) > 1 - 1e-12 ? Math.sign(ratio) : ratio;
    return { sdx, sdy, covariance: r === 0 ? 0 : covariance, r };
}

export function serializeCorrelation({ step, pairs, curved }: CorrelationState) {
    return { step, points: pairs.flatMap(({ x, y }) => [x, y]), curved };
}

export function correlationState(saved: unknown): CorrelationState {
    const { step, points, curved } = (saved ?? {}) as Record<string, unknown>;
    const [weight, sleep] = axesOf('cats');
    const initial = patterns[0].pairs;
    const valid = Array.isArray(points) && points.length === 2 * initial.length && points.every(Number.isFinite);
    return {
        step: step === 1 || step === 2 ? step : 0,
        curved: curved !== false,
        pairs: valid
            ? initial.map((_, i) => ({ x: snap(weight, points[2 * i]), y: snap(sleep, points[2 * i + 1]) }))
            : initial,
    };
}
