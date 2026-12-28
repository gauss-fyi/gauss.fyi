// Simulates draws in chunks and streams them to the page. A draw is a value of
// an additive process, the average of a sample from a population, or the slope
// fitted to a simulated regression sample.
//
// Each draw depends only on its parameters, its index, and the seed, so chunks
// can be any size and arrive in order without changing the result. A new run, or a
// cancel, stops the previous run at its next chunk boundary.
import { catStatistics, normalIntervals } from '@/lib/catSampling';
import { cauchyMeans, normalScores, uniformMeanSampler } from '@/lib/centralLimitCases';
import { loadStats, type Stats } from '@/lib/stats';
import { toShockKind } from '@/lib/shock-kind';
import type { FromWorker, RunRequest, ToWorker } from './protocol';

// The run allowed to keep posting chunks. A new run replaces it, and a cancel clears it.
let activeRunId: number | undefined;

self.onmessage = (event: MessageEvent<ToWorker>) => {
    const message = event.data;

    if (message.type === 'run') {
        activeRunId = message.runId;
        void run(message);
    } else if (activeRunId === message.runId) {
        activeRunId = undefined;
    }
};

async function run(request: RunRequest): Promise<void> {
    try {
        const source = request.source;
        const draw = await prepareDraws(source, request.seed, request.start);
        for (let start = request.start; start < request.n; start += request.chunkSize) {
            if (request.runId !== activeRunId) return;

            const count = Math.min(request.chunkSize, request.n - start);
            const values = draw(start, count);
            post({ type: 'chunk', runId: request.runId, start, values }, [values.buffer]);

            await yieldToMessages();
        }

        post({ type: 'done', runId: request.runId });
    } catch (error) {
        post({ type: 'error', runId: request.runId, message: String(error) });
    }
}

async function prepareDraws(source: RunRequest['source'], seed: number, first: number) {
    if (source.kind === 'uniform-mean-z') {
        const draw = uniformMeanSampler(source.sampleSize, seed, first);
        return (_start: number, count: number) => draw(count);
    }
    if (source.kind === 'cat-statistic') {
        return (start: number, count: number) =>
            catStatistics(source.weights, seed, source.sampleSize, source.statistic, start, count);
    }
    const stats = await loadStats();
    return (start: number, count: number) => simulate(stats, source, seed, start, count);
}

function simulate(
    wasm: Stats,
    source: Exclude<RunRequest['source'], { kind: 'cat-statistic' | 'uniform-mean-z' }>,
    seed: number,
    start: number,
    count: number,
): Float64Array {
    if (source.kind === 'normal-z') return normalScores(source.sampleSize, seed, start, count);
    if (source.kind === 'cauchy-means') return cauchyMeans(source.sampleSize, seed, start, count);
    if (source.kind === 'score-stats') return wasm.score_sample_stats(source.sampleSize, start, count, seed);
    if (source.kind === 'normal-interval') return normalIntervals(wasm, seed, source.sampleSize, start, count);
    if (source.kind === 'normal-t') return wasm.normal_sample_t(source.sampleSize, start, count, seed);
    if (source.kind === 'normal-stats') return wasm.normal_sample_stats(source.sampleSize, start, count, seed);

    if (source.kind === 'process') {
        const { shock, k, scale, noiseSd } = source;
        return wasm.simulate_process(toShockKind(shock), k, scale, noiseSd, start, count, seed);
    }

    if (source.kind === 'regression-slopes') {
        const { params, groups, sampleSize, center } = source;
        // Four numbers per fitted sample; the slope is the second.
        const fits = wasm.regression_fits(Float64Array.from(params), groups, sampleSize, start, count, seed);
        const slopes = new Float64Array(count);
        for (let i = 0; i < count; i++) slopes[i] = fits[4 * i + 1] - center;

        return slopes;
    }

    const { lo, hi, weights, sampleSize } = source;
    if (source.kind === 'sample-stats' || source.kind === 'sample-t' || source.kind === 'sample-variance') {
        const stats = wasm.simulate_sample_stats(lo, hi, Float64Array.from(weights), sampleSize, start, count, seed);
        // The second half holds the sample SD with n − 1 degrees of freedom.
        if (source.kind === 'sample-stats') {
            // Keep each mean beside its SD when the worker appends another chunk.
            const pairs = new Float64Array(2 * count);
            for (let i = 0; i < count; i++) {
                pairs[2 * i] = stats[i];
                pairs[2 * i + 1] = stats[count + i];
            }
            return pairs;
        }
        if (source.kind === 'sample-variance') return stats.subarray(count).map((sd) => sd * sd);
        const root = Math.sqrt(sampleSize);
        return Float64Array.from({ length: count }, (_, i) => ((stats[i] - source.center) * root) / stats[count + i]);
    }

    const means = wasm.simulate_sample_means(lo, hi, Float64Array.from(weights), sampleSize, start, count, seed);
    const scale = source.kind === 'sample-z' ? source.standardError : 1;
    for (let i = 0; i < means.length; i++) means[i] = (means[i] - source.center) / scale;

    return means;
}

function post(message: FromWorker, transfer: Transferable[] = []): void {
    self.postMessage(message, { transfer });
}

// Lets a queued cancel or new run arrive before the next chunk starts.
function yieldToMessages(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 0));
}
