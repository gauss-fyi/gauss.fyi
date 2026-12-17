import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';
import { CatFigures } from '../resources/js/components/concept/CatFigures';
import { catStatistics } from '../resources/js/lib/catSampling';

vi.mock('@/hooks/useSimulation', () => ({
    useDraws: ({ weights, sampleSize }: { weights: number[]; sampleSize: number }, count: number, seed: number) => ({
        values: catStatistics(weights, seed, sampleSize, 'mean', 0, count),
        received: count,
    }),
}));

test('the sample size comparison keeps both axes fixed and shows the original population twice', () => {
    const html = renderToStaticMarkup(<CatFigures group="sampleSizes" seed={123} />);
    expect(html).toContain('n = 25</strong>');
    expect(html).toContain('n = 2,500</strong>');
    expect(html.match(/10,000 draws/g)).toHaveLength(2);
    const ticks = [...html.matchAll(/<canvas.*?<\/svg>/g)].map(([chart]) =>
        [...chart.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]),
    );
    expect(ticks).toHaveLength(2);
    expect(ticks[0]).toContain('15%');
    expect(ticks[1]).toEqual(ticks[0]);
    expect(html.match(/Population · Daily distance/g)).toHaveLength(2);
});

test('only the east-west five-cat panel uses signed positions', () => {
    const html = renderToStaticMarkup(<CatFigures group="smallSamples" seed={123} />);
    expect(html).toContain('Daily distance, 10,000 means of 5 cats');
    expect(html).toContain('Miles east (+) and west (−) from home, 10,000 means of 5 cats');
    expect(html).not.toMatch(/<button|role="slider"|<input/);
});

test('all four read-only presets appear, with no normal curve for constant data', () => {
    const html = renderToStaticMarkup(<CatFigures group="populationShapes" seed={123} />);
    for (const name of ['Flat', 'Two humps', 'One spike', 'LOL']) expect(html).toContain('Population · ' + name);
    expect(html.match(/<canvas/g)).toHaveLength(4);
    expect(html.match(/σ = 0/g)).toHaveLength(1);
    expect(html.match(/stroke-series-2/g)).toHaveLength(3);
    expect(html).not.toMatch(/<button|role="slider"|<input/);
});

test('the uniform comparison holds sample size fixed as the number of draws grows', () => {
    const html = renderToStaticMarkup(<CatFigures group="drawCounts" seed={123} />);
    for (const count of ['100', '1,000', '10,000']) expect(html).toContain('Uniform, ' + count + ' means of 50 cats');
    expect(html.match(/Population · Uniform/g)).toHaveLength(3);
});
