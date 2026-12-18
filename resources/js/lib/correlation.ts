import { axesOf, covarianceOf, meanOf } from './covariance';

export type Pair = { x: number; y: number };

export type CorrelationState = {
    step: number;
    pairs: Pair[];
    target?: number;
    cats?: CatCells;
    reverse?: boolean;
};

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

export function pearsonCalculation(pairs: Pair[]) {
    const stats = correlationStats(pairs);
    const mx = meanOf(pairs.map((p) => p.x));
    const my = meanOf(pairs.map((p) => p.y));
    const rows = pairs.map(({ x, y }) => {
        const dx = x - mx;
        const dy = y - my;
        const zx = stats.sdx ? dx / stats.sdx : null;
        const zy = stats.sdy ? dy / stats.sdy : null;
        return {
            x,
            y,
            dx,
            dy,
            product: dx * dy,
            xx: dx * dx,
            yy: dy * dy,
            zx,
            zy,
            zProduct: zx === null || zy === null ? null : zx * zy,
        };
    });
    return { ...stats, rows };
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

export function serializeCorrelation({ step, pairs, target, cats, reverse }: CorrelationState) {
    return {
        step,
        version: 5,
        points: pairs.flatMap(({ x, y }) => [x, y]),
        cats: (cats ?? initialCats).map((cell) => cell ?? -1),
        reverse: reverse ?? false,
        target: target ?? null,
    };
}

function restorePairs(points: unknown) {
    if (!Array.isArray(points) || points.length !== 2 * positive.length || !points.every(Number.isFinite)) return;
    const clamp = (value: number, [lo, hi]: [number, number]) => Math.max(lo, Math.min(hi, value));
    return positive.map((_, i) => ({
        x: clamp(points[2 * i], weight.domain),
        y: clamp(points[2 * i + 1], sleep.domain),
    }));
}

export function correlationState(saved: unknown): CorrelationState {
    const {
        step,
        points,
        spearmanPoints,
        curved: useCurve,
        target,
        cats,
        counts,
        reverse,
        version,
    } = (saved ?? {}) as Record<string, unknown>;
    // Before the methods were split, step 2 was the zero-correlation example.
    const legacyZero = version === undefined && step === 2;
    const selected = legacyZero ? 1 : step;
    const initial = legacyZero ? (useCurve === false ? scattered : curved) : patterns[0].pairs;
    const pairs = legacyZero ? undefined : restorePairs(points);
    // Version 3 stored separate points for Spearman. Keep the data visible when the link was shared.
    const rankData = version === 3 && step === 2 ? (restorePairs(spearmanPoints) ?? rankExamples[0].pairs) : undefined;
    return {
        step:
            typeof selected === 'number' && Number.isInteger(selected) && selected >= 0 && selected <= 5 ? selected : 0,
        cats: restoreCats(cats, counts),
        reverse: reverse === true,
        target: !rankData && pairs && typeof target === 'number' && Math.abs(target) <= 1 ? target : undefined,
        pairs: rankData ?? pairs ?? initial,
    };
}

// Midranks give every tied observation the average of the positions it occupies.
function ranks(values: number[]) {
    return values.map((v) => 1 + values.filter((a) => a < v).length + (values.filter((a) => a === v).length - 1) / 2);
}

export function rankPairs(pairs: Pair[]) {
    const x = ranks(pairs.map((p) => p.x));
    const y = ranks(pairs.map((p) => p.y));
    return x.map((v, i) => ({ x: v, y: y[i] }));
}

const increasingCurve = [
    { x: 2.8, y: 10 },
    { x: 3.8, y: 10.1 },
    { x: 4.7, y: 10.3 },
    { x: 5.5, y: 10.7 },
    { x: 6.2, y: 11.4 },
    { x: 6.7, y: 12.5 },
    { x: 7, y: 14.5 },
    { x: 7.2, y: 17 },
    { x: 7.3, y: 20 },
];

export const rankExamples = [
    { label: 'Curved', pairs: increasingCurve },
    {
        label: 'Reversed',
        pairs: increasingCurve.map(({ x, y }) => ({ x: weight.domain[0] + weight.domain[1] - x, y })),
    },
    { label: 'Ties', pairs: paired([10, 11, 11, 13, 15, 14, 17, 16, 19]) },
];

// Indices identify cats across plots. Each value is a cell in the 3 × 2 table
// (indoor, both, outdoor × no, yes). A removed cat leaves its index vacant.
export type CatCells = (number | null)[];
export const initialCats: CatCells = [1, 2, 1, 0, 3, 1, 4, 1, 1];

export function catCounts(cats: CatCells) {
    const counts = [0, 0, 0, 0, 0, 0];
    for (const cell of cats) if (cell !== null) counts[cell]++;
    return counts;
}

export function catsForCounts(cats: CatCells, counts: number[]): CatCells {
    const remaining = [...counts];
    const next = cats.map((cell) => {
        if (cell === null || !remaining[cell]) return null;
        remaining[cell]--;
        return cell;
    });
    const additions = remaining.flatMap((n, cell) => Array<number>(n).fill(cell));
    let added = 0;
    for (let i = 0; i < next.length && added < additions.length; i++) {
        if (next[i] === null) next[i] = additions[added++];
    }
    return next.concat(additions.slice(added));
}

function restoreCats(cats: unknown, counts: unknown) {
    if (
        Array.isArray(cats) &&
        cats.length <= 6 * 99 &&
        cats.every((cell) => Number.isInteger(cell) && cell >= -1 && cell < 6)
    ) {
        return cats.map((cell) => (cell === -1 ? null : cell)) as CatCells;
    }
    // Older links saved only the six counts.
    if (Array.isArray(counts) && counts.length === 6 && counts.every((n) => Number.isInteger(n) && n >= 0 && n <= 99))
        return catsForCounts(initialCats, counts);
    return initialCats;
}

export function catTable(counts: number[], split: boolean, reverse: boolean) {
    const [a, b, c, d, e, f] = counts;
    const rows = [
        [a, b],
        [c, d],
        [e, f],
    ];
    const [indoor, both, outdoor] = reverse ? rows.map(([no, yes]) => [yes, no]) : rows;
    return split
        ? [0, 1].map((status) => [indoor[status], both[status], outdoor[status]])
        : [indoor, [both[0] + outdoor[0], both[1] + outdoor[1]]];
}

export function editCount(cats: CatCells, split: boolean, housing: number, status: number, delta: number): CatCells {
    const source = delta > 0 ? 1 - status : status;
    let remaining = Math.abs(delta);
    // Flipping the low bit changes only the spay/neuter status, even in the combined outdoor row.
    return cats.map((cell) => {
        if (!remaining || cell === null || cell % 2 !== source) return cell;
        const residence = Math.floor(cell / 2);
        if ((split ? residence : Math.min(residence, 1)) !== housing) return cell;
        remaining--;
        return cell ^ 1;
    });
}

export function association(rows: number[][]) {
    const totals = rows.map((row) => row.reduce((sum, count) => sum + count, 0));
    const columns = rows[0].map((_, j) => rows.reduce((sum, row) => sum + row[j], 0));
    const n = totals.reduce((sum, total) => sum + total, 0);
    const expected = totals.map((total) => columns.map((column) => (n ? (total * column) / n : 0)));
    const dimension = Math.min(totals.filter((t) => t > 0).length, columns.filter((t) => t > 0).length) - 1;
    let chiSquare = 0;
    rows.forEach((row, i) =>
        row.forEach((count, j) => {
            const e = expected[i][j];
            if (e > 0) chiSquare += (count - e) ** 2 / e;
        }),
    );
    const [[a, b], [c, d]] = rows;
    const phi =
        rows.length === 2 && columns.length === 2 && dimension > 0
            ? (a * d - b * c) / Math.sqrt(totals[0] * totals[1] * columns[0] * columns[1])
            : null;
    const v = dimension > 0 ? Math.sqrt(chiSquare / (n * dimension)) : null;
    return { totals, columns, n, expected, phi, v, chiSquare };
}
