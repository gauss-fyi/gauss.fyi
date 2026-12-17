import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';

import { varianceAxis, VarianceExperiment } from '../resources/js/components/concept/VarianceExperiment';
import { pileScale, tickValues } from '../resources/js/components/viz/DotPile';
import { binCounts, binOf } from '../resources/js/lib/histogram';
import { defaultFreedomState } from '../resources/js/lib/freedom';

vi.mock('@inertiajs/react', () => ({ usePage: () => ({ props: { topics: [] } }) }));
const text = [
    '{{playHint}}',
    'Try increasing the sample size.',
    '{{varianceSimulation}}',
    '### Correcting the bias',
    '{{correctedSimulation}}',
    '{{estimatesTable}}',
].join('\n\n');

// Two samples with sums of squares 4 and 8. The worker returns the corrected variance.
vi.mock('@/hooks/useSimulation', () => ({
    useDraws: ({ sampleSize }: { sampleSize: number }) => ({
        values: Float64Array.of(4 / (sampleSize - 1), 8 / (sampleSize - 1)),
        received: 2,
    }),
}));
vi.mock('@/hooks/useStats', () => ({
    useStats: () => ({
        draw_sample: (_lo: number, _hi: number, _weights: Float64Array, n: number, index: number) => {
            const d = index === 0 ? Math.sqrt(2) : 2;
            return Float64Array.of(5 - d, 5 + d, ...Array(n - 2).fill(5));
        },
    }),
}));

test.each([2, 5, 25])('both plots use the same samples of size %i before and after the correction', (sampleSize) => {
    for (const sampleCount of [1, 2]) {
        const state = { ...defaultFreedomState(), sampleSize, sampleCount, correctedSampleCount: sampleCount };
        const html = renderToStaticMarkup(<VarianceExperiment text={text} state={state} update={() => {}} />);
        const [before, after] = html.split('Correcting the bias');
        const samples = sampleCount === 1 ? '1 sample' : '2 samples';
        const averageSS = sampleCount === 1 ? 4 : 6;
        for (const plot of [before, after]) {
            expect(plot).toContain('Average SS');
            expect(plot).toContain('True population variance');
            expect(plot).toContain(`>${averageSS.toFixed(3)}</dd>`);
        }
        expect(before).toContain(`${(sampleCount * 4).toFixed(3)} around the sample mean`);
        expect(before).toContain(`>${sampleSize}</dd>`);
        expect(after).toContain(`>${sampleSize - 1}</dd>`);
        expect(before).toContain(
            `SS ÷ n for ${samples} of ${sampleSize} observations. Average ${(averageSS / sampleSize).toFixed(3)}.`,
        );
        expect(after).toContain(
            `SS ÷ (n − 1) for ${samples} of ${sampleSize} observations. Average ${(averageSS / (sampleSize - 1)).toFixed(3)}.`,
        );
        expect(before).not.toContain('SS ÷ (n − 1)');
        expect(after).toContain('Expected average');
    }
});

test.each([
    [2, 1],
    [1, 2],
])('each plot and comparison row uses its own sample count (%i, %i)', (sampleCount, correctedSampleCount) => {
    const state = { ...defaultFreedomState(), sampleSize: 5, sampleCount, correctedSampleCount };
    const html = renderToStaticMarkup(<VarianceExperiment text={text} state={state} update={() => {}} />);
    const [before, after] = html.split('Correcting the bias');
    const [first, second] = html.split('<tbody>')[1].split('</tr>');
    expect(before).toContain('Average ' + (sampleCount === 1 ? '0.800' : '1.200'));
    expect(after).toContain('Average ' + (correctedSampleCount === 1 ? '1.000' : '1.500'));
    expect(first).toContain(sampleCount === 1 ? '>0.800</td>' : '>1.600</td>');
    expect(second).toContain(correctedSampleCount === 1 ? '>1.000</td>' : '>2.000</td>');
});

test('sample actions precede each plot and the shared settings follow the first plot', () => {
    const html = renderToStaticMarkup(
        <VarianceExperiment text={text} state={defaultFreedomState()} update={() => {}} />,
    );
    expect(html).toMatch(/Click Play to watch.*Try increasing the sample size.*<button/s);
    const [first, second] = html.split('Correcting the bias');
    for (const section of [first, second]) {
        expect(section).toMatch(/Play.*Add 1 sample.*Reset.*<canvas/s);
        expect(section).toContain(`Add ${(10_000).toLocaleString()}`);
    }
    expect(first).toMatch(/<canvas.*Population mean.*Population range.*Sample size \(n\).*<details/s);
    expect(first.split('<canvas')[0]).not.toContain('Population mean');
    expect(second).not.toContain('Sample size (n)');
});

test.each([3, 5, 15])('the population range follows the selected mean of %i', (populationMean) => {
    const state = { ...defaultFreedomState(), populationMean };
    const html = renderToStaticMarkup(<VarianceExperiment text={text} state={state} update={() => {}} />);
    expect(html).toContain(`>${populationMean - 3} to ${populationMean + 3}</strong>`);
});

test('the observed miss compares the running average with the population variance, in either direction', () => {
    const state = { ...defaultFreedomState(), sampleSize: 2, sampleCount: 1 };
    const [first, second] = renderToStaticMarkup(
        <VarianceExperiment text={text} state={state} update={() => {}} />,
    ).split('Correcting the bias');
    expect(first).toMatch(/Observed miss from true variance \(%\)<\/dt><dd[^>]*>33.3% below/);
    expect(first).toMatch(/Expected miss \(1\/n\)<\/dt><dd[^>]*>50% below/);
    expect(second).toMatch(/Observed miss from true variance \(%\)<\/dt><dd[^>]*>33.3% above/);
    expect(second).toMatch(/Expected miss<\/dt><dd[^>]*>0%/);
});

test('a running average equal to the population variance has zero observed miss even before correction', () => {
    const state = { ...defaultFreedomState(), sampleSize: 2, sampleCount: 2 };
    const html = renderToStaticMarkup(<VarianceExperiment text={text} state={state} update={() => {}} />);
    expect(html).toMatch(/Observed miss from true variance \(%\)<\/dt><dd[^>]*>0%/);
    expect(html).toMatch(/Expected miss \(1\/n\)<\/dt><dd[^>]*>50% below/);
});

test('both three-SD ranges fit on the same nonnegative axis for every sample size', () => {
    for (let n = 2; n <= 100; n++) {
        const {
            domain: [low, high],
            spread,
        } = varianceAxis(n);
        expect(spread ** 2).toBeCloseTo((9 * (0.8 + 2 / (n - 1))) / n, 10);
        expect(low).toBeGreaterThanOrEqual(0);
        for (const scale of [1, (n - 1) / n]) {
            expect(low).toBeLessThanOrEqual(Math.max(0, scale * (3 - 3 * spread)));
            expect(high).toBeGreaterThanOrEqual(scale * (3 + 3 * spread));
        }
    }
});

test.each([240, 816])('ticks and bins stay put across large batches at width %i', (width) => {
    const { domain, spread } = varianceAxis(100);
    const ticks = tickValues(domain);
    const initial = pileScale(domain, width, 50, spread, true);
    for (const total of [1_000, 8_193, 10_001, 30_001, 1_000_000]) {
        const scale = pileScale(domain, width, total, spread, true);
        expect(ticks.map(scale.x)).toEqual(ticks.map(initial.x));
        expect(scale.binWidth).toBe(initial.binWidth);
    }
    const values = Float64Array.of(0, 1, 3, 6, 9);
    const counts = binCounts(values, values.length, domain, initial.binWidth, 0, true);
    expect(counts.reduce((sum, value) => sum + value, 0)).toBe(values.length);
    expect(counts[0]).toBe(2);
    expect(counts.at(-1)).toBe(2);
    expect(binOf(9, domain, initial.binWidth, initial.bins)).toBe(initial.bins - 1);
});
