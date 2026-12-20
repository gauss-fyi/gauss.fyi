import { loadStats } from '@/lib/stats';
import { CUTOFF_DRAWS, tPercentiles } from '@/lib/tPercentiles';

self.onmessage = async ({ data }: MessageEvent<{ n: number; seed: number; levels: number[] }>) => {
    try {
        const stats = await loadStats();
        const scores = stats.normal_sample_t(data.n, 0, CUTOFF_DRAWS, data.seed);
        const components = stats.normal_t_components(data.n, 5, data.seed);
        self.postMessage({ components, histograms: tPercentiles(scores, data.levels) });
    } catch (error) {
        reportError(error);
    }
};
