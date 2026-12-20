import { bisectLeft } from 'd3-array';
import type { Stats } from './stats';
import type { Alternative } from './pValues';

export const CUTOFF_DRAWS = 1_000_000;

function histogram(sorted: Float64Array, side: Alternative, alpha: number) {
    const outside = Math.round(alpha * sorted.length);
    const rank = side === 'less' ? outside : sorted.length - outside;
    // Put the line between adjacent observations, before binning for display.
    const cutoff = (sorted[rank - 1] + sorted[rank]) / 2;
    const edge = Math.max(4, 2 * Math.ceil(Math.abs(cutoff) * 0.7));
    const start = side === 'two-sided' ? 0 : -edge;
    const binCount = 80;
    const bins = [];
    let left = bisectLeft(sorted, start);
    const before = left;
    for (let i = 1; i <= binCount; i++) {
        const right = bisectLeft(sorted, (start * binCount + (edge - start) * i) / binCount);
        bins.push(right - left);
        left = right;
    }
    return { bins, start, edge, cutoff, outside, offScale: before + sorted.length - left };
}

// Reuse the same draws for every test and level. Only the summaries leave the worker.
export function tPercentiles(scores: Float64Array, levels: number[]) {
    const summarize = (side: Alternative) => Object.fromEntries(levels.map((p) => [p, histogram(scores, side, p)]));
    scores.sort();
    const less = summarize('less');
    const greater = summarize('greater');
    for (let i = 0; i < scores.length; i++) scores[i] = Math.abs(scores[i]);
    scores.sort();
    return { less, greater, 'two-sided': summarize('two-sided') };
}

export type CutoffHistogram = ReturnType<typeof histogram>;

export interface SampleHistogram {
    start: number;
    edge: number;
    bins: number[];
    offScale: number;
}

function emptyBins(start: number, edge: number): SampleHistogram {
    return { start, edge, bins: Array(80).fill(0), offScale: 0 };
}

function addValue(histogram: SampleHistogram, value: number) {
    const { start, edge, bins } = histogram;
    const i = Math.floor(((value - start) * bins.length) / (edge - start));
    if (i < 0 || i >= bins.length) histogram.offScale++;
    else bins[i]++;
}

// Keep a tick at 1 (s = σ) as the spread changes with the sample size.
function ratioBins(df: number) {
    if (df <= 10) return emptyBins(0, 4);
    if (df <= 25) return emptyBins(0, 2);
    if (df <= 100) return emptyBins(0.5, 1.5);
    return emptyBins(0.8, 1.2);
}

export function sampleProducts(
    stats: Pick<Stats, 'normal_t_components'>,
    n: number,
    seed: number,
    levels: number[],
    draws = CUTOFF_DRAWS,
) {
    const scores = new Float64Array(draws);
    const components = new Float64Array(10);
    const df = n - 1;
    const ratios = ratioBins(df);
    const products = emptyBins(-4, 4);
    // Keep only the scores needed for sorting and the first five pairs for the table.
    const chunk = 50_000;
    for (let start = 0; start < draws; start += chunk) {
        const pairs = stats.normal_t_components(n, start, Math.min(chunk, draws - start), seed);
        if (start === 0) components.set(pairs.subarray(0, 10));
        for (let i = 0; i < pairs.length; i += 2) {
            const ratio = 1 / pairs[i + 1];
            const t = pairs[i] * ratio;
            scores[start + i / 2] = t;
            addValue(ratios, ratio);
            addValue(products, t);
        }
    }
    return { components, ratios, products, histograms: tPercentiles(scores, levels) };
}

export function ratioDensity(stats: Pick<Stats, 'chi_square_pdf_grid'>, df: number, xs: number[]) {
    // R = σ/s and Q = df/R². Transform the chi-square density by |dQ/dR|.
    const density = stats.chi_square_pdf_grid(
        df,
        xs.map((r) => (r > 0 ? df / (r * r) : 1)),
    );
    return density.map((y, i) => (xs[i] > 0 ? y * ((2 * df) / xs[i] ** 3) : 0));
}
