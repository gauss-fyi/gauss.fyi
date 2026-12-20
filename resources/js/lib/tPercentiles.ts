import { bisectLeft } from 'd3-array';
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
