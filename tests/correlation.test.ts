import { expect, test } from 'vite-plus/test';
import {
    association,
    catTable,
    editCount,
    initialCats,
    catCounts,
    rankPairs,
    rankExamples,
    correlationState,
    directionDraw,
    correlationStats,
    pearsonCalculation,
    curved,
    patterns,
    pairsAtCorrelation,
    pairsAroundLine,
    scattered,
    serializeCorrelation,
} from '../resources/js/lib/correlation';
import { seeded } from '../resources/js/lib/spread';
import { measurement } from '../resources/js/lib/units';

test('rearranging the same values can give a U-shape or scatter with exactly zero correlation', () => {
    expect(scattered).not.toEqual(curved);
    for (const axis of ['x', 'y'] as const) {
        expect(scattered.map((p) => p[axis]).sort((a, b) => a - b)).toEqual(
            curved.map((p) => p[axis]).sort((a, b) => a - b),
        );
    }
    for (const pairs of [scattered, curved]) expect(correlationStats(pairs).r).toBe(0);
});

test('changing weight units scales covariance but preserves the coefficient and its limits', () => {
    const pounds = measurement('us', 'kg');
    for (const { pairs } of patterns) {
        const kg = correlationStats(pairs);
        const lb = correlationStats(pairs.map(({ x, y }) => ({ x: pounds.value(x), y })));
        expect(lb.covariance).toBeCloseTo(pounds.value(kg.covariance), 12);
        expect(lb.r).toBeCloseTo(kg.r!, 12);
    }
    const [positive, negative, zero, down, up] = patterns.map(({ pairs }) => correlationStats(pairs).r);
    expect(positive).toBeGreaterThan(0);
    expect(positive).toBeLessThan(1);
    expect(negative).toBeCloseTo(-positive!);
    expect([zero, down, up]).toEqual([0, -1, 1]);
});

test('constant values make r undefined even after unit conversion', () => {
    for (const axis of ['x', 'y']) {
        expect(correlationStats(curved.map((p) => ({ ...p, [axis]: 3.1 }))).r).toBeNull();
    }
});

test('old zero-correlation shares open Pearson and new shares restore each method', () => {
    expect(correlationState({ step: 2, curved: false })).toMatchObject({ step: 1, pairs: scattered });
    for (const step of [0, 1, 2, 3, 4, 5]) {
        expect(correlationState(serializeCorrelation({ ...correlationState(null), step })).step).toBe(step);
    }
});

test('sharing restores the step and moved points', () => {
    const state = {
        step: 2,
        cats: initialCats,
        reverse: false,
        pairs: curved.map((p, i) => (i ? p : { x: 3.1, y: 18.5 })),
    };
    expect(correlationState(serializeCorrelation(state))).toEqual(state);
    expect(correlationState({ step: 9, points: [0, 1] })).toEqual(correlationState(null));
});

test('the strength slider matches the actual coefficient without moving weights or clipping sleep times', () => {
    const moved = [...patterns[0].pairs];
    moved[1] = { x: 7.5, y: 9 };
    moved[2] = { x: 7.4, y: 21 };
    const inputs = [
        ...patterns.map((p) => p.pairs),
        moved,
        pairsAroundLine({ x: 6.123, y: 9.2 }, { x: 3.5, y: 20.8 }, seeded(12)),
    ];
    for (const pairs of inputs) {
        for (const target of [-1, -0.98, -0.55, 0, 0.23, 0.91, 1]) {
            const state = { step: 1, pairs, target };
            const adjusted = pairsAtCorrelation(state);
            expect(correlationStats(adjusted).r).toBeCloseTo(target, 10);
            expect(adjusted.map((p) => p.x)).toEqual(pairs.map((p) => p.x));
            expect(adjusted.every((p) => p.y >= 9 && p.y <= 21)).toBe(true);
            expect(pairsAtCorrelation(correlationState(serializeCorrelation(state)))).toEqual(adjusted);
        }
    }
});

test('drawing the same line gives fresh scatter while keeping the fitted line through the clicks', () => {
    const random = seeded(15);
    const from = { x: 3, y: 12 };
    for (const to of [
        { x: 6, y: 20 },
        { x: 6, y: 10 },
        { x: 6, y: 12 },
        { x: 3.04, y: 19 },
    ]) {
        const pairs = pairsAroundLine(from, to, random);
        const { covariance, sdx, r } = correlationStats(pairs);
        expect(pairs).toHaveLength(9);
        expect(pairs).not.toEqual(pairsAroundLine(from, to, random));
        expect(pairs.every((p) => p.x >= 2.5 && p.x <= 7.5 && p.y >= 9 && p.y <= 21)).toBe(true);
        expect(Math.abs(r!)).toBeLessThan(1);
        const slope = covariance / sdx ** 2;
        expect(slope).toBeCloseTo((to.y - from.y) / (to.x - from.x), 9);
        expect(pairs.reduce((sum, p) => sum + p.y - slope * (p.x - from.x), 0) / pairs.length).toBeCloseTo(from.y, 9);
    }
});

test('each direction click redraws the points, with the requested sign and optional slider strength', () => {
    const random = seeded(55);
    for (const direction of [-1, 1]) {
        const first = directionDraw(direction, undefined, random);
        const second = directionDraw(direction, undefined, random);
        expect(first.pairs).not.toEqual(second.pairs);
        expect(Math.sign(correlationStats(first.pairs).r!)).toBe(direction);
        const custom = directionDraw(direction, 0.42, random);
        const points = pairsAtCorrelation({ step: 0, ...custom });
        expect(correlationStats(points).r).toBeCloseTo(direction * 0.42, 12);
    }
});

test('Pearson and Spearman share one dataset and older links keep the points shown when shared', () => {
    const state = { ...correlationState(null), step: 2, target: -0.55 };
    const saved = serializeCorrelation(state);
    expect(correlationState(saved)).toEqual(state);
    const legacy = { ...saved, version: 3, spearmanPoints: rankExamples[2].pairs.flatMap(({ x, y }) => [x, y]) };
    expect(pairsAtCorrelation(correlationState(legacy))).toEqual(rankExamples[2].pairs);
    expect(pairsAtCorrelation(correlationState({ ...legacy, step: 1 }))).toEqual(pairsAtCorrelation(state));
    expect(pairsAtCorrelation(correlationState({ ...legacy, spearmanPoints: null }))).toEqual(rankExamples[0].pairs);
});

test('Spearman uses the ordering of the measurements and averages tied ranks', () => {
    const [increasing, decreasing, tied] = rankExamples;
    expect(correlationStats(increasing.pairs).r).toBeLessThan(0.85);
    expect(correlationStats(rankPairs(increasing.pairs)).r).toBe(1);
    expect(correlationStats(rankPairs(decreasing.pairs)).r).toBe(-1);
    expect(rankPairs(tied.pairs).map(({ y }) => y)).toEqual([1, 2.5, 2.5, 4, 6, 5, 8, 7, 9]);
    expect(correlationStats(rankPairs(tied.pairs.map(({ y }) => ({ x: 3, y })))).r).toBeNull();
});

test('phi equals Pearson on the binary observations and reversing a code preserves V', () => {
    const initialCounts = catCounts(initialCats);
    expect(initialCats).toHaveLength(patterns[0].pairs.length);
    const table = catTable(initialCounts, false, false);
    const observations = table.flatMap((row, x) =>
        row.flatMap((count, y) => Array.from({ length: count }, () => ({ x, y }))),
    );
    const { phi, v } = association(table);
    expect(phi).toBe(-0.5);
    expect(phi).toBeCloseTo(correlationStats(observations).r!);
    expect(v).toBe(0.5);
    expect(association(catTable(initialCounts, false, true))).toMatchObject({ phi: 0.5, v });
    const split = association(catTable(initialCounts, true, false));
    expect(split.n).toBe(9);
    expect(split.phi).toBeNull();
    expect(split.columns).toEqual([6, 2, 1]);
    expect(split.totals).toEqual([3, 6]);
    expect(split.expected).toEqual([
        [2, 2 / 3, 1 / 3],
        [4, 4 / 3, 2 / 3],
    ]);
    expect(association(catTable(initialCounts, true, true)).v).toBeCloseTo(split.v!);
    expect(split.chiSquare).toBeCloseTo(3);
    expect(split.v).toBeCloseTo(Math.sqrt(3 / 9));
});

test('count edits switch only spay status in the selected group and survive sharing', () => {
    const cats = [...initialCats];
    cats[0] = 3;
    const more = editCount(cats, false, 1, 1, 1);
    expect(more).toEqual([3, 3, 1, 0, 3, 1, 4, 1, 1]);
    const fewer = editCount(more, true, 1, 1, -2);
    expect(fewer).toEqual([2, 2, 1, 0, 3, 1, 4, 1, 1]);
    const state = { ...correlationState(null), step: 3, cats: fewer, reverse: true };
    expect(correlationState(serializeCorrelation(state))).toEqual(state);
    expect(correlationState({ cats: [6] }).cats).toEqual(initialCats);
});

test('the two count tables keep each cat in its original residence at both limits', () => {
    for (const split of [false, true]) {
        const table = catTable(catCounts(initialCats), split, false);
        table.forEach((row, i) => {
            for (const [j, value] of row.entries()) {
                for (const delta of [-1, 1]) {
                    const next = editCount(initialCats, split, split ? j : i, split ? i : j, delta);
                    expect(next.map((c) => c! >> 1)).toEqual(initialCats.map((c) => c! >> 1));
                    const other = split ? table[1 - i][j] : row[1 - j];
                    const n = delta > 0 ? other : value;
                    expect(next.filter((cell, k) => cell !== initialCats[k])).toHaveLength(n ? 1 : 0);
                    expect(catTable(catCounts(next), split, false)[i][j]).toBe(value + (n ? delta : 0));
                }
            }
        });
    }
});

test('old shared counts remain editable without adding or removing cats', () => {
    const counts = [4, 12, 5, 3, 7, 1];
    const cats = correlationState({ counts }).cats!;
    expect(catCounts(cats)).toEqual(counts);
    expect(catCounts(editCount(cats, true, 2, 1, 1))).toEqual([4, 12, 5, 3, 6, 2]);
    expect(correlationState({ counts: [0, 1, -1, 1, 1, 1] }).cats).toEqual(initialCats);
});

test('empty margins are undefined unless at least two rows and columns remain', () => {
    expect(
        association([
            [0, 0],
            [0, 0],
        ]),
    ).toMatchObject({ phi: null, v: null });
    expect(
        association([
            [3, 0],
            [1, 0],
            [0, 0],
        ]).v,
    ).toBeNull();
    expect(
        association([
            [3, 0],
            [0, 4],
            [0, 0],
        ]).v,
    ).toBeCloseTo(1);
    expect(
        association([
            [3, 3],
            [7, 7],
        ]),
    ).toMatchObject({ phi: 0, v: 0 });
});

test('the Pearson table uses n for both variances, covariance and the average z-score product', () => {
    const pairs = [
        { x: 1, y: 4 },
        { x: 2, y: 1 },
        { x: 3, y: 1 },
    ];
    const { rows, covariance, sdx, sdy, r } = pearsonCalculation(pairs);
    expect(rows[0]).toMatchObject({ dx: -1, dy: 2, product: -2, xx: 1, yy: 4 });
    expect(covariance).toBe(-1);
    expect(sdx).toBeCloseTo(Math.sqrt(2 / 3));
    expect(sdy).toBeCloseTo(Math.sqrt(2));
    expect(r).toBeCloseTo(-Math.sqrt(3) / 2);
    expect(rows.reduce((sum, row) => sum + row.zProduct!, 0) / pairs.length).toBeCloseTo(r!);
    const flat = pearsonCalculation(pairs.map((p) => ({ ...p, x: 2 })));
    expect(flat.r).toBeNull();
    expect(flat.rows.every((row) => row.zx === null && row.zProduct === null)).toBe(true);
});
