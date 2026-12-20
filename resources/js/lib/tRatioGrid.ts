// Indices are thousandths throughout. The sparse upper tail can extend far past 1.
export interface RatioBin {
    lo: number;
    hi: number;
    count: number;
    weight: number;
    weightedRatio: number;
    contributions: number[];
}

export function ratioGrid(data: Float64Array, normal: number, student: number, twoSided: boolean, alpha: number) {
    const length = data[0];
    const tail = new Float64Array(length + 1);
    for (let i = length - 1; i >= 0; i--) tail[i] = tail[i + 1] + data[i + 1];
    const draws = tail[0];
    const pairs = data.subarray(length + 1);
    let mean = 0;
    for (let i = 0; i < pairs.length; i += 2) mean += (pairs[i] + 0.5) * pairs[i + 1];
    mean /= 1000 * draws;
    const cutoffs = [normal, normal * mean, student];

    // For a given ratio r all cells past |z| = cutoff/r reject. A suffix sum
    // counts them in O(1). Symmetry puts half the mass in each direction.
    function probability(index: number, cutoff: number) {
        const first = Math.floor((Math.abs(cutoff) * 1e6) / (index + 0.5) + 0.5);
        return (tail[first] ?? 0) / (twoSided ? draws : 2 * draws);
    }
    function bin(lo: number, hi: number): RatioBin {
        let count = 0,
            weightedRatio = 0;
        const contributions = [0, 0, 0];
        for (let i = 0; i < pairs.length; i += 2) {
            const index = pairs[i];
            if (index < lo) continue;
            if (index >= hi) break;
            const n = pairs[i + 1];
            count += n;
            weightedRatio += (index + 0.5) * n;
            for (let j = 0; j < cutoffs.length; j++) contributions[j] += n * probability(index, cutoffs[j]);
        }
        return {
            lo,
            hi,
            count,
            weight: count / draws,
            weightedRatio: weightedRatio / (1000 * draws),
            contributions: contributions.map((x) => x / draws),
        };
    }
    function split(edges: number[]) {
        return edges
            .slice(1)
            .map((hi, i) => bin(edges[i], hi))
            .filter((row) => row.count > 0);
    }
    function children({ lo, hi }: RatioBin) {
        // Expand the open-ended last row one order of magnitude at a time.
        if (hi === Infinity) {
            const step = lo === 1700 ? 100 : 10 ** Math.floor(Math.log10(lo));
            const end = lo === 1700 ? 2000 : step * 10;
            const edges = [];
            for (let x = lo; x <= end; x += step) edges.push(x);
            return split([...edges, Infinity]);
        }
        const width = hi - lo;
        if (width <= 1) return [];
        const parts = width === 700 ? 7 : 10;
        return split(Array.from({ length: parts + 1 }, (_, i) => lo + (i * width) / parts));
    }
    // Locate the weighted quantile without using the theoretical t cutoff.
    function quantile() {
        if (!twoSided && alpha === 0.5) return 0;
        let lo = 0,
            hi = 1;
        const rate = (cutoff: number) => {
            let sum = 0;
            for (let i = 0; i < pairs.length; i += 2) sum += pairs[i + 1] * probability(pairs[i], cutoff);
            return sum / draws;
        };
        while (rate(hi) > alpha) hi *= 2;
        for (let k = 0; k < 32; k++) {
            const mid = (lo + hi) / 2;
            if (rate(mid) > alpha) lo = mid;
            else hi = mid;
        }
        return normal < 0 ? -hi : hi;
    }
    const rows = split([0, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, Infinity]);
    return {
        cutoffs,
        simulated: quantile(),
        total: bin(0, Infinity),
        rows,
        maxContribution: Math.max(...rows.flatMap((row) => row.contributions)),
        children,
    };
}
