/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';
import { ContinuousDistributionWalkthrough } from '../resources/js/components/concept/ContinuousDistributionWalkthrough';
import * as stats from '../resources/js/wasm/stats_wasm.js';

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({
        props: {
            simulation: 'overview',
            content: { overview: { blocks: { 'step-1': { title: 'Density', body: '{{distribution}}' } } } },
        },
    }),
}));
vi.mock('@/hooks/useStats', () => ({ useStats: () => stats }));
stats.initSync({ module: readFileSync('resources/js/wasm/stats_wasm_bg.wasm') });

test.each([
    ['beta', 0.5, '18.75%'],
    ['gamma', 6, '57.68%'],
    ['chi-square', 4, '59.40%'],
    ['weibull', 3, '63.21%'],
    ['cauchy', 1, '75.00%'],
] as const)('the %s lesson shows its initial cutoff on the plots and in the table', (kind, cutoff, probability) => {
    const html = renderToStaticMarkup(<ContinuousDistributionWalkthrough kind={kind} />);
    expect(html).toContain(`aria-valuetext="${cutoff}, cumulative probability ${probability}"`);
    const table = html
        .split('<table')[1]
        .split('</table>')[0]
        .replace(/<[^>]+>/g, '');
    expect(table).toContain(`P(X ≤ ${cutoff})${probability}`);
    if (kind === 'cauchy') {
        expect(table).toContain('Median0');
        expect(table).toContain('MeanUndefined');
        expect(table).toContain('VarianceUndefined');
    }
    expect(html).toContain('Simulate 1,000');
    expect(html).not.toMatch(/Infinity|NaN|katex-error|\{\{/);
});

test('moving the Weibull scale changes the lifetime but not the probability at that scale', () => {
    for (const [shape, scale] of [
        [0.7, 0.5],
        [1, 10],
        [5, 2.5],
    ]) {
        const [, , , probability] = stats.continuous_grid('weibull', shape, scale, [scale]);
        expect(probability).toBeCloseTo(1 - Math.exp(-1), 12);
        const draws = stats.continuous_draws('weibull', shape, scale, 1);
        expect(draws).toHaveLength(1000);
        expect(draws.filter((x) => x <= scale).length / draws.length).toBeCloseTo(probability, 1);
    }
});
