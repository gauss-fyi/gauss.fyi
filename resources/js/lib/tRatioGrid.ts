// Indices are thousandths throughout. The sparse upper tail can extend far past 1.
export interface RatioBin {
    lo: number;
    hi: number;
    count: number;
    weight: number;
    weightedRatio: number;
    mean: number;
}

export function ratioGrid(data: Float64Array) {
    let draws = 0;
    for (let i = 1; i < data.length; i += 3) draws += data[i];

    function bin(lo: number, hi: number): RatioBin {
        let count = 0,
            sum = 0;
        for (let i = 0; i < data.length; i += 3) {
            if (data[i] < lo) continue;
            if (data[i] >= hi) break;
            count += data[i + 1];
            sum += data[i + 2];
        }
        return { lo, hi, count, weight: count / draws, mean: count ? sum / count : 0, weightedRatio: sum / draws };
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
    const rows = split([0, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, Infinity]);
    return { total: bin(0, Infinity), rows, children };
}
