import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';
import { CovarianceWalkthrough } from '../resources/js/components/concept/CovarianceWalkthrough';
import { FreedomWalkthrough } from '../resources/js/components/concept/FreedomWalkthrough';
import { SpreadWalkthrough } from '../resources/js/components/concept/SpreadWalkthrough';
import { PairPlot } from '../resources/js/components/viz/PairPlot';
import { axesOf, defaultCovarianceState } from '../resources/js/lib/covariance';
import { defaultFreedomState } from '../resources/js/lib/freedom';
import { defaultSpreadState } from '../resources/js/lib/spread';
import { measurement } from '../resources/js/lib/units';

vi.mock('@inertiajs/react', () => ({ usePage: () => ({ props: { topics: [] } }) }));

test('a point on a mean line belongs to neither pair of quadrants', () => {
    const html = renderToStaticMarkup(
        <CovarianceWalkthrough state={{ ...defaultCovarianceState(), step: 2 }} update={() => {}} />,
    );
    expect(html).toContain('>agree: 8<');
    expect(html).toContain('>disagree: 1<');
    expect(html).toContain('>on a mean line: 1<');
    expect(html).toContain('Agree: 8. Disagree: 1. On a mean line: 1.');
});

test('ties on either axis and at the centroid stay neutral after conversion', () => {
    const [xAxis, yAxis] = axesOf('cats');
    const pairs = [
        [4, 15],
        [5, 14],
        [5, 15],
        [5, 16],
        [6, 15],
    ].map(([kg, y]) => ({ x: measurement('us', 'kg').value(kg), y }));
    const html = renderToStaticMarkup(
        <PairPlot pairs={pairs} xAxis={xAxis} yAxis={yAxis} quadrants means description="Deviations." />,
    );
    expect(html).toContain('Agree: 0. Disagree: 0. On a mean line: 5.');
});

test('converted weights use approximate equalities and keep full precision between steps', () => {
    const spread = (step: number) =>
        renderToStaticMarkup(<SpreadWalkthrough state={{ ...defaultSpreadState(), step }} update={() => {}} />);
    expect(spread(2)).toContain(String.raw`&amp;\approx 6.17 - 11.133`);
    expect(spread(2)).toContain(String.raw`&amp;\approx -4.960`);
    expect(spread(3)).toContain(String.raw`&amp;\approx 24.606`);
    const df = renderToStaticMarkup(<FreedomWalkthrough state={defaultFreedomState()} update={() => {}} />);
    expect(df).toContain(String.raw`&amp;\approx 101.85 - 88.63`);
    expect(df).toContain(String.raw`&amp;\approx 13.23`);
});
