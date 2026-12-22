/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';

import { NormalDistributionWalkthrough } from '../resources/js/components/concept/NormalDistributionWalkthrough';
import { StudentOverviewWalkthrough } from '../resources/js/components/concept/StudentOverviewWalkthrough';
import { ContinuousCdf } from '../resources/js/components/viz/ContinuousCdf';
import { areaState } from '../resources/js/lib/normalArea';
import { parseStudentState } from '../resources/js/lib/studentT';
import * as stats from '../resources/js/wasm/stats_wasm.js';

vi.mock('@inertiajs/react', () => ({ usePage: () => ({ props: {} }) }));
vi.mock('@/hooks/useStats', () => ({ useStats: () => stats }));
stats.initSync({ module: readFileSync('resources/js/wasm/stats_wasm_bg.wasm') });

test('the normal CDF uses the saved mean, SD and cutoff independently of the interval', () => {
    const state = areaState({ mean: 2, sd: 0.5, cdfCutoff: 1.5, middle: 95 });
    const html = renderToStaticMarkup(<NormalDistributionWalkthrough state={state} update={() => {}} />);
    expect(html).toContain('P(X ≤ 1.5)');
    expect(html).toContain('aria-valuetext="1.5, cumulative probability 15.87%"');
});

test('the t CDF includes the tail beyond the visible domain at one degree of freedom', () => {
    const state = parseStudentState({ df: 1, x: -5 }, false);
    const html = renderToStaticMarkup(<StudentOverviewWalkthrough state={state} update={() => {}} />);
    expect(html).toContain('P(T ≤ −5)');
    expect(html).toContain('aria-valuetext="−5, cumulative probability 6.28%"');
});

test('a density with infinite endpoints has finite chart coordinates', () => {
    const points = [
        { x: 0, density: Infinity, cdf: 0 },
        { x: 0.5, density: 2 / Math.PI, cdf: 0.5 },
        { x: 1, density: Infinity, cdf: 1 },
    ];
    for (const { x } of points) {
        const html = renderToStaticMarkup(<ContinuousCdf points={points} cutoff={x} onChange={() => {}} />);
        expect(html).not.toMatch(/NaN|Infinity/);
    }
});
