import { axesOf, covarianceOf, meanOf } from './covariance';

export type Pair = { x: number; y: number };

export type CorrelationState = { step: number; pairs: Pair[]; curved: boolean; target?: number };

const positive = [11, 14, 12, 16, 13, 18, 15, 19, 17];
const line = [11, 12, 13, 14, 15, 16, 17, 18, 19];
const paired = (sleep: number[]) => sleep.map((y, i) => ({ x: 3 + i / 2, y }));

// These two permutations have the same marginal distributions and exactly zero covariance.
export const scattered = paired([13, 19, 11.5, 15.5, 11, 13, 19, 11.5, 15.5]);
export const curved = paired([19, 15.5, 13, 11.5, 11, 11.5, 13, 15.5, 19]);
export const patterns = [
    { label: 'Positive', direction: 1, pairs: paired(positive) },
    { label: 'Negative', direction: -1, pairs: paired([...positive].reverse()) },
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

const [weight, sleep] = axesOf('cats');

// Remove the component parallel to standardized x, leaving only scatter.
function scatter(x: number[], values: number[]) {
    const center = meanOf(values);
    const projection = meanOf(values.map((v, i) => (v - center) * x[i]));
    const residuals = values.map((v, i) => v - center - projection * x[i]);
    if (sd(residuals) > 1e-10) return residuals;
    // A perfect fit has no residuals. Project a single offset instead.
    const k = x.findIndex((v) => Math.abs(v) <= 1);
    return x.map((v, i) => Number(i === k) - (1 + x[k] * v) / x.length);
}

// Work along the visible part of the line so even short gestures spread the cats out.
export function pairsAroundLine(from: Pair, to: Pair, random = Math.random): Pair[] {
    const dx = Math.abs(to.x - from.x) < 1e-10 ? 0 : to.x - from.x;
    const dy = Math.abs(to.y - from.y) < 1e-10 ? 0 : to.y - from.y;
    let start = -Infinity;
    let end = Infinity;
    for (const [origin, delta, [lo, hi]] of [
        [from.x, dx, weight.domain],
        [from.y, dy, sleep.domain],
    ] as const) {
        if (!delta) continue;
        const a = (lo - origin) / delta;
        const b = (hi - origin) / delta;
        start = Math.max(start, Math.min(a, b));
        end = Math.min(end, Math.max(a, b));
    }
    if (!Number.isFinite(start)) return paired(positive);
    // Leave space for noise at both ends, especially for steep lines.
    const positions = positive.map((_, i) => (i + 0.75 + random() * 0.5) / (positive.length + 1));
    const center = meanOf(positions);
    const width = sd(positions);
    // Keep the fitted line through both clicks as the noise changes.
    const noise = scatter(
        positions.map((t) => (t - center) / width),
        positions.map(() => random() - 0.5),
    );
    const [lo, hi] = sleep.domain;
    const amount = 0.8 + random() * 2.1;
    const points = positions.map((u) => {
        const t = start + (end - start) * u;
        return { x: from.x + t * dx, y: from.y + t * dy };
    });
    const room = points.map(({ y }, i) => {
        if (noise[i] === 0) return Infinity;
        return (noise[i] > 0 ? hi - y : lo - y) / noise[i];
    });
    const scale = Math.min(amount / sd(noise), 0.9 * Math.min(...room));
    return points.map(({ x, y }, i) => ({ x, y: y + scale * noise[i] }));
}

export function directionDraw(direction: number, target?: number, random = Math.random) {
    const from = { x: 3, y: direction > 0 ? 12 : 18 };
    const to = { x: 7, y: direction > 0 ? 18 : 12 };
    const pairs = pairsAroundLine(from, to, random);
    return { pairs, target: target && Math.abs(target) < 1 ? direction * Math.abs(target) : undefined };
}

// Keep the original points as the slider's reference so a round trip through ±1
// restores the scatter, even though the straight line has no residuals.
export function pairsAtCorrelation({ pairs, target }: CorrelationState): Pair[] {
    if (target === undefined) return pairs;
    const { sdx, sdy, r } = correlationStats(pairs);
    if (r === null) return pairs;
    const mx = meanOf(pairs.map((p) => p.x));
    const my = meanOf(pairs.map((p) => p.y));
    const x = pairs.map((p) => (p.x - mx) / sdx);
    const residuals = scatter(x, Math.abs(r) === 1 ? scattered.map((p) => p.y) : pairs.map((p) => p.y));
    const spread = sd(residuals);
    // The two components have unit variance. These weights give y unit
    // variance and correlation target with x. Scale the whole set to fit.
    const z = x.map((v, i) => target * v + (Math.sqrt(1 - target ** 2) * residuals[i]) / spread);
    const [low, high] = sleep.domain;
    const scale = Math.min(sdy, (high - my) / Math.max(...z), (low - my) / Math.min(...z));
    return pairs.map((p, i) => ({ x: p.x, y: my + scale * z[i] }));
}

export function serializeCorrelation({ step, pairs, curved, target }: CorrelationState) {
    return { step, points: pairs.flatMap(({ x, y }) => [x, y]), curved, target: target ?? null };
}

export function correlationState(saved: unknown): CorrelationState {
    const { step, points, curved, target } = (saved ?? {}) as Record<string, unknown>;
    const clamp = (value: number, [lo, hi]: [number, number]) => Math.max(lo, Math.min(hi, value));
    const initial = patterns[0].pairs;
    const valid = Array.isArray(points) && points.length === 2 * initial.length && points.every(Number.isFinite);
    return {
        step: step === 1 || step === 2 ? step : 0,
        curved: curved !== false,
        target: valid && typeof target === 'number' && Math.abs(target) <= 1 ? target : undefined,
        pairs: valid
            ? initial.map((_, i) => ({
                  x: clamp(points[2 * i], weight.domain),
                  y: clamp(points[2 * i + 1], sleep.domain),
              }))
            : initial,
    };
}
