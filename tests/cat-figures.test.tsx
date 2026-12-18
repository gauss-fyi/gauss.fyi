import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';
import { CatFigures } from '../resources/js/components/concept/CatFigures';
import { CatCoverage, MeanCoverageTable, useCatPrecision } from '../resources/js/components/concept/CatPrecision';
import { catPopulation, catStatistics, parseCatState } from '../resources/js/lib/catSampling';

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
    expect(html.match(/10,000 draws/g)).toHaveLength(1);
    const ticks = [...html.matchAll(/<canvas.*?<\/svg>/g)].map(([chart]) =>
        [...chart.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]),
    );
    expect(ticks).toHaveLength(2);
    expect(ticks[0]).toContain('10%');
    expect(ticks[1]).toEqual(ticks[0]);
    expect(html.match(/Population · Outdoor cats/g)).toHaveLength(2);
    expect(html).not.toMatch(/Median|Mode/);
});

test('the standard deviation comparison marks one SD on each side of the mean on a shared scale', () => {
    const html = renderToStaticMarkup(<CatFigures group="standardDeviations" seed={123} />);
    expect(html).toContain('±1 SD of sample means');
    for (const n of [10, 50, 250]) expect(html).toContain('Outdoor cats, 10,000 means of ' + n + ' cats');
    expect(html).not.toContain('μ =');
    expect(html.match(/stroke-gold/g)).toHaveLength(3);
    expect([...html.matchAll(/>SD = ([\d.]+) mi<\/text>/g)].map(([, sd]) => sd)).toEqual(['0.317', '0.142', '0.063']);
    const widths = [...html.matchAll(/<rect [^>]*width="([\d.]+)"[^>]*fill-series-1 opacity-10/g)].map(([, width]) =>
        Number(width),
    );
    expect(widths).toHaveLength(3);
    expect(widths[0] / widths[1]).toBeCloseTo(Math.sqrt(5));
    expect(widths[0] / widths[2]).toBeCloseTo(5);
});

test('the floor effect comparison uses the same mixed population at n = 5 and n = 10', () => {
    const html = renderToStaticMarkup(<CatFigures group="smallSamples" seed={123} />);
    expect(html).toContain('Outdoor + indoor cats, 10,000 means of 10 cats');
    expect(html).toContain('Outdoor + indoor cats, 10,000 means of 5 cats');
    expect(html.match(/μ = /g)).toHaveLength(2);
    expect(html.match(/Median<strong/g)).toHaveLength(2);
    expect(html.match(/Modes?<strong/g)).toHaveLength(2);
    expect(html).toMatch(/Mode<strong[^>]*>0<\/strong>/);
    expect(html).not.toMatch(/<button|role="slider"|<input/);
});

test('all four read-only presets have a normal curve, zooming in on the narrow spike', () => {
    const html = renderToStaticMarkup(<CatFigures group="populationShapes" seed={123} />);
    for (const name of ['Flat', 'Two humps', 'One spike', 'LOL']) expect(html).toContain('Population · ' + name);
    expect(html.match(/<canvas/g)).toHaveLength(4);
    expect(html).not.toMatch(/σ = 0|μ = |stroke-gold/);
    const spike = html.split('One spike, 10,000 means')[1].split('</svg>')[0];
    const ticks = [...spike.matchAll(/<text [^>]*>([\d.]+)<\/text>/g)].map((m) => Number(m[1]));
    expect(ticks.length).toBeGreaterThan(1);
    expect(Math.max(...ticks) - Math.min(...ticks)).toBeLessThan(0.3);
    expect(html.match(/stroke-series-2/g)).toHaveLength(4);
    expect(html).not.toMatch(/<button|role="slider"|<input/);
});

test('coverage counts the same 10,000 means as the plot, including draws outside the visible axis', () => {
    function Coverage() {
        const model = useCatPrecision(parseCatState({ precisionSize: 10 }), 123, true);
        return <CatCoverage model={model} />;
    }
    const html = renderToStaticMarkup(<Coverage />);
    const { weights } = parseCatState({});
    const draws = catStatistics(weights, 123, 10, 'mean', 0, 10_000);
    expect(draws.some((v) => v > 3 * 1.609344)).toBe(true);
    const rows = html.split('<tbody')[1].split('</tr>');
    for (const [index, multiple] of [1, 2, 2.576].entries()) {
        const { mean, sd } = catPopulation(weights).moments;
        const count = draws.filter((v) => Math.abs(v - mean) <= (multiple * sd) / Math.sqrt(10)).length;
        expect(rows[index]).toContain(count.toLocaleString('en-US'));
        expect(rows[index]).toContain((count / 100).toFixed(2) + '%');
    }
});

test('quadrupling n twice halves the standard error twice on matching axes', () => {
    const html = renderToStaticMarkup(<CatFigures group="fourfold" seed={123} />);
    for (const n of [25, 100, 400]) expect(html).toContain('n = ' + n + '</strong>');
    const widths = [...html.matchAll(/<rect [^>]*width="([\d.]+)"[^>]*fill-series-1 opacity-10/g)].map(([, width]) =>
        Number(width),
    );
    expect(widths).toHaveLength(3);
    expect(widths[0] / widths[1]).toBeCloseTo(2);
    expect(widths[1] / widths[2]).toBeCloseTo(2);
    expect(html.match(/>SE = [\d.]+ mi</g)).toEqual(['>SE = 0.20 mi<', '>SE = 0.10 mi<', '>SE = 0.05 mi<']);
});

test('the simulated SD and theoretical SE are compared before rounding', () => {
    function Difference({ seed }: { seed: number }) {
        const { difference } = useCatPrecision(parseCatState({}), seed, true);
        return <>{difference}</>;
    }
    const { weights, precisionSize } = parseCatState({});
    const se = catPopulation(weights).moments.sd / Math.sqrt(precisionSize);
    for (const seed of [123, 456, 789]) {
        const means = catStatistics(weights, seed, precisionSize, 'mean', 0, 10_000);
        const average = means.reduce((a, b) => a + b) / means.length;
        const sd = Math.sqrt(means.reduce((sum, v) => sum + (v - average) ** 2, 0) / (means.length - 1));
        const html = renderToStaticMarkup(<Difference seed={seed} />);
        expect(Number(html)).toBeCloseTo(Math.abs(sd - se), 10);
    }
});

test('confidence intervals compares the plotted draws with fixed standard normal areas', () => {
    function Tables({ size }: { size: number }) {
        const model = useCatPrecision(parseCatState({ precisionSize: size }), 123, true);
        return (
            <>
                <MeanCoverageTable model={model} />
                <MeanCoverageTable model={model} normal />
            </>
        );
    }
    const { weights } = parseCatState({});
    const { mean, sd } = catPopulation(weights).moments;
    for (const size of [5, 20]) {
        const [, simulated, normal] = renderToStaticMarkup(<Tables size={size} />).split('<tbody');
        const means = catStatistics(weights, 123, size, 'mean', 0, 10000);
        for (const [i, z] of [1, 2, 2.576].entries()) {
            const inside = means.filter((x) => Math.abs(x - mean) <= (z * sd) / Math.sqrt(size)).length;
            expect(simulated.split('</tr>')[i]).toContain(inside.toLocaleString('en-US'));
            expect(simulated.split('</tr>')[i]).toContain((inside / 100).toFixed(2) + '%');
            const normalRow = normal.split('</tr>')[i];
            const expected = [6827, 9545, 9900][i];
            expect(normalRow).toContain((expected / 100).toFixed(2) + '%');
            expect(normalRow).not.toContain(' pp');
            const difference = (inside - expected) / 100;
            expect(simulated.split('</tr>')[i]).toContain((difference > 0 ? '+' : '') + difference.toFixed(2) + ' pp');
        }
    }
});
