import { loadStats } from '@/lib/stats';

self.onmessage = async ({ data }: MessageEvent<{ df: number; seed: number }>) => {
    try {
        const stats = await loadStats();
        const grid = stats.t_ratio_grid(data.df, 10_000_000, data.seed);
        self.postMessage(grid, { transfer: [grid.buffer] });
    } catch (error) {
        reportError(error);
    }
};
