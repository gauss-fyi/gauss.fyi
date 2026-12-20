import { loadStats } from '@/lib/stats';
import { sampleProducts } from '@/lib/tPercentiles';

self.onmessage = async ({ data }: MessageEvent<{ n: number; seed: number; levels: number[] }>) => {
    try {
        const stats = await loadStats();
        self.postMessage(sampleProducts(stats, data.n, data.seed, data.levels));
    } catch (error) {
        reportError(error);
    }
};
