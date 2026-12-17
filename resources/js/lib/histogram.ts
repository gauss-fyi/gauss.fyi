// On a fixed axis the two end bins also collect values outside the displayed range.
export function binCounts(
    values: Float64Array,
    n: number,
    domain: [number, number],
    width: number,
    offset = 0,
    foldTails = false,
): Uint32Array {
    const bins = binCount(domain, width);
    const counts = new Uint32Array(bins);
    for (let i = 0; i < n; i++) {
        const bin = binOf(values[i] + offset, domain, width, foldTails ? bins : undefined);
        if (bin >= 0 && bin < bins) counts[bin]++;
    }

    return counts;
}

// Bin centers start at the lower axis limit and advance by one width.
export function binOf(value: number, domain: [number, number], width: number, foldInto?: number): number {
    // Halfway values belong to the higher bin. Allow for roundoff in the
    // coordinates and division (e.g. 0.565 / 0.01 is just below 56.5).
    const roundoff = 4 * Number.EPSILON * Math.max(Math.abs(value), Math.abs(domain[0]));
    // Keep the correction tiny relative to a bin even on axes far from zero.
    const tolerance = Math.min(roundoff, width * 1e-9);
    const bin = Math.floor((value - domain[0] + tolerance) / width + 0.5);
    return foldInto === undefined ? bin : Math.max(0, Math.min(foldInto - 1, bin));
}

export function binCount(domain: [number, number], width: number): number {
    return binOf(domain[1], domain, width) + 1;
}
