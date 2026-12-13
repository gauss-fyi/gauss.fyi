import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';

import { VarianceExperiment } from '../resources/js/components/concept/VarianceExperiment';
import { defaultFreedomState } from '../resources/js/lib/freedom';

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
        const state = { ...defaultFreedomState(), sampleSize, sampleCount };
        const html = renderToStaticMarkup(<VarianceExperiment state={state} update={() => {}} />);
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

test('sample actions precede each plot and the shared settings follow the first plot', () => {
    const html = renderToStaticMarkup(<VarianceExperiment state={defaultFreedomState()} update={() => {}} />);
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
    const html = renderToStaticMarkup(<VarianceExperiment state={state} update={() => {}} />);
    expect(html).toContain(`>${populationMean - 3} to ${populationMean + 3}</strong>`);
});

test('the observed miss compares the running average with the population variance, in either direction', () => {
    const state = { ...defaultFreedomState(), sampleSize: 2, sampleCount: 1 };
    const [first, second] = renderToStaticMarkup(<VarianceExperiment state={state} update={() => {}} />).split(
        'Correcting the bias',
    );
    expect(first).toMatch(/Observed miss from true variance \(%\)<\/dt><dd[^>]*>33.3% below/);
    expect(first).toMatch(/Expected miss \(1\/n\)<\/dt><dd[^>]*>50% below/);
    expect(second).toMatch(/Observed miss from true variance \(%\)<\/dt><dd[^>]*>33.3% above/);
    expect(second).toMatch(/Expected miss<\/dt><dd[^>]*>0%/);
});

test('a running average equal to the population variance has zero observed miss even before correction', () => {
    const state = { ...defaultFreedomState(), sampleSize: 2, sampleCount: 2 };
    const html = renderToStaticMarkup(<VarianceExperiment state={state} update={() => {}} />);
    expect(html).toMatch(/Observed miss from true variance \(%\)<\/dt><dd[^>]*>0%/);
    expect(html).toMatch(/Expected miss \(1\/n\)<\/dt><dd[^>]*>50% below/);
});
