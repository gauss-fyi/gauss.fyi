/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vite-plus/test';
import { StudentTails, TestDecision, village } from '../resources/js/components/concept/PValuesWalkthrough';
import { catPopulation } from '../resources/js/lib/catSampling';
import { significanceLevel, simulatedTails, twoSidedMeanTest } from '../resources/js/lib/pValues';
import { measurement } from '../resources/js/lib/units';
import * as stats from '../resources/js/wasm/stats_wasm.js';

stats.initSync({ module: readFileSync('resources/js/wasm/stats_wasm_bg.wasm') });

test('the simulated null is two miles and both tails include ties in either direction', () => {
    const mean = measurement('us', 'km').value(catPopulation(village).moments.mean);
    expect(mean).toBeCloseTo(2, 12);
    const means = Float64Array.of(1, 1.7, 1.8, 2, 2, 2.2, 2.3, 2.3, 3);
    for (const observed of [1.7, 2.3]) {
        const { lower, upper, tails } = simulatedTails(means, mean, observed);
        expect(lower).toBeCloseTo(1.7);
        expect(upper).toBeCloseTo(2.3);
        expect([...tails]).toEqual([1, 1.7, 2.3, 2.3, 3]);
    }
    expect(simulatedTails(means, mean, mean).tails).toEqual(means);
});

test('one-sided simulations count ties at the observed mean even on the opposite side of the null', () => {
    const means = Float64Array.of(1, 1.5, 1.5, 2, 2.25, 3);
    expect([...simulatedTails(means, 2, 1.5, 'less').tails]).toEqual([1, 1.5, 1.5]);
    expect([...simulatedTails(means, 2, 1.5, 'greater').tails]).toEqual([1.5, 1.5, 2, 2.25, 3]);
    expect([...simulatedTails(means, 2, 2.25, 'less').tails]).toEqual([1, 1.5, 1.5, 2, 2.25]);
    expect([...simulatedTails(means, 2, 2.25, 'greater').tails]).toEqual([2.25, 3]);
});

test('two-sided t probabilities use n − 1 df and do not depend on distance units', () => {
    for (const factor of [1, 1.609344]) {
        for (const sign of [1, -1]) {
            const result = twoSidedMeanTest(stats, (2 + sign * 0.2093024) * factor, 0.1 * factor, 20, 2 * factor);
            expect(result?.p).toBeCloseTo(0.05, 6);
            expect(result?.t).toBeCloseTo(sign * 2.093024, 6);
        }
    }
    expect(twoSidedMeanTest(stats, 2, 1, 20, 2)?.p).toBeCloseTo(1);
    expect(twoSidedMeanTest(stats, 2, 0, 20, 2)).toBeUndefined();
});

test('the t plot shades both tails and handles off-scale scores', () => {
    const plot = (t: number) =>
        renderToStaticMarkup(<StudentTails stats={stats} df={19} t={t} p={t === 0 ? 1 : 0.00001} />);
    expect(plot(0)).toContain('clip-path=');
    expect(plot(-11)).toContain('p &lt; 0.0001');
    expect(plot(-11)).toContain('beyond the edges');
});

test('the decision compares the unrounded p-value with the selected significance level', () => {
    const decision = (p: number, alpha = '0.05') => renderToStaticMarkup(<TestDecision p={p} alpha={alpha} />);
    expect(significanceLevel(undefined)).toBe('0.05');
    expect(significanceLevel('0.01')).toBe('0.01');
    expect(significanceLevel('0.99')).toBe('0.05');
    expect(decision(0.05)).toContain('>reject<');
    expect(decision(0.050001)).toContain('just above 0.05');
    expect(decision(0.050001)).toContain('fail to reject');
    expect(decision(0.049999)).toContain('just below 0.05');
    expect(decision(0.049999)).toContain('>reject<');
    expect(decision(0.049999, '0.01')).toContain('fail to reject');
    expect(decision(0)).toContain('less than 0.0001');
});
