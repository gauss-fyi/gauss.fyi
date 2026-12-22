import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';
import { DiscreteDistributionWalkthrough } from '../resources/js/components/concept/DiscreteDistributionWalkthrough';
import { type DiscreteModel, drawCount, massGrid, moments } from '../resources/js/lib/discreteDistribution';
import { seeded } from '../resources/js/lib/spread';

test('the binomial includes zero and all successes', () => {
    const model = { kind: 'binomial', n: 2, p: 0.25 } as const;
    expect(massGrid(model)).toEqual([
        { k: 0, probability: 9 / 16, cumulative: 9 / 16 },
        { k: 1, probability: 6 / 16, cumulative: 15 / 16 },
        { k: 2, probability: 1 / 16, cumulative: 1 },
    ]);
    expect(moments(model)).toEqual({ mean: 0.5, variance: 0.375 });
});

test('the geometric counts the trial with the first success', () => {
    const model = { kind: 'geometric', p: 0.25 } as const;
    const grid = massGrid(model);
    expect(grid[0]).toEqual({ k: 1, probability: 0.25, cumulative: 0.25 });
    expect(grid[2]).toEqual({ k: 3, probability: 0.75 ** 2 * 0.25, cumulative: 1 - 0.75 ** 3 });
    expect(moments(model)).toEqual({ mean: 4, variance: 12 });
});

test('Poisson masses start at exp(−λ) and accumulate at integer counts', () => {
    const model = { kind: 'poisson', lambda: 4 } as const;
    const grid = massGrid(model);
    expect(grid[0].probability).toBeCloseTo(Math.exp(-4), 13);
    expect(grid[2].probability).toBeCloseTo(8 * Math.exp(-4), 13);
    expect(grid[2].cumulative).toBeCloseTo(13 * Math.exp(-4), 13);
    expect(moments(model)).toEqual({ mean: 4, variance: 4 });
});

test('each CDF jump equals its mass and infinite tails are left out of the visible range', () => {
    const models: DiscreteModel[] = [
        { kind: 'binomial', n: 30, p: 0.1 },
        { kind: 'binomial', n: 30, p: 0.95 },
        { kind: 'geometric', p: 0.1 },
        { kind: 'geometric', p: 0.95 },
        { kind: 'poisson', lambda: 0.5 },
        { kind: 'poisson', lambda: 12 },
    ];
    for (const model of models) {
        let total = 0;
        for (const { cumulative, probability } of massGrid(model)) {
            expect(cumulative).toBeGreaterThanOrEqual(total);
            expect(cumulative - total).toBeCloseTo(probability, 12);
            total = cumulative;
        }
        if (model.kind === 'binomial') expect(total).toBe(1);
        else {
            expect(total).toBeGreaterThanOrEqual(0.995);
            expect(total).toBeLessThan(1);
        }
    }
});

test('simulated counts agree with theoretical probabilities, including beyond the last plotted count', () => {
    const models: DiscreteModel[] = [
        { kind: 'binomial', n: 10, p: 0.6 },
        { kind: 'geometric', p: 0.25 },
        { kind: 'poisson', lambda: 4 },
    ];
    for (const model of models) {
        const random = seeded(42);
        const sample = Array.from({ length: 50_000 }, () => drawCount(model, random));
        const grid = massGrid(model);
        const { k, cumulative } = grid[3];
        expect(sample.filter((x) => x <= k).length / sample.length).toBeCloseTo(cumulative, 2);
        if (model.kind !== 'binomial') expect(sample.some((x) => x > grid[grid.length - 1].k)).toBe(true);
    }
});

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({
        props: {
            simulation: 'overview',
            content: { overview: { blocks: { 'step-1': { title: 'Counts', body: '{{distribution}}' } } } },
        },
    }),
}));

test.each([
    ['binomial', 6, '25.08%', '61.77%'],
    ['poisson', 4, '19.54%', '62.88%'],
    ['geometric', 3, '14.06%', '57.81%'],
] as const)('the %s lesson links both plots at one initial cutoff', (kind, k, mass, cumulative) => {
    const html = renderToStaticMarkup(<DiscreteDistributionWalkthrough kind={kind} />);
    expect(html).toContain(`P(X = ${k}) is ${mass}`);
    expect(html).toContain(`P(X ≤ ${k}) is ${cumulative}`);
    expect(html).toContain('Simulate 1,000');
    expect(html).not.toMatch(/NaN|katex-error|\{\{/);
});
