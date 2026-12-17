import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';
import { CatSamplingWalkthrough } from '../resources/js/components/concept/CatSamplingWalkthrough';
import { parseCatState, type Statistic } from '../resources/js/lib/catSampling';

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({
        props: {
            simulation: 'sample-means',
            content: {
                'sample-means': {
                    blocks: {
                        'step-1': { title: 'Population', body: '{{population}}' },
                        'step-2': { title: 'Taking a sample', body: '{{samples}}' },
                        'step-many-samples': { title: 'Many samples', body: '{{samples}}' },
                        'step-3': { title: 'Distribution', body: '{{shape}}' },
                        'step-standard-error': { title: 'Standard error', body: '{{samples}}' },
                        'step-quantifying-uncertainty': { title: 'Quantifying uncertainty', body: '{{samples}}' },
                        'step-normal-approximation': { title: 'Shape', body: '{{shape}}' },
                    },
                },
            },
        },
    }),
}));

function renderDraws(revealed: number, step = 2, statistic: Statistic = 'mean', n = 1, fantasy = false) {
    const noop = () => {};
    const playback = {
        playing: false,
        revealed,
        play: noop,
        pause: noop,
        pauseAt: noop,
        reset: noop,
        add: noop,
        showAll: noop,
    };
    return renderToStaticMarkup(
        <CatSamplingWalkthrough
            state={parseCatState({ step, statistic, n, fantasy })}
            seed={20260101}
            playback={playback}
            update={noop}
            redraw={noop}
        />,
    );
}

test('the running average, signed error and SD use only the sample means shown', () => {
    const empty = renderDraws(0);
    expect(empty).not.toContain('Avg =');
    expect(empty.match(/<dd[^>]*>—<\/dd>/g)).toHaveLength(3);
    const first = renderDraws(1);
    expect(first).toContain('Avg = 0.5592');
    expect(first.match(/<dd[^>]*>—<\/dd>/g)).toHaveLength(1);
    const second = renderDraws(2);
    expect(second).toContain('SD of sample means');
    expect(second).toContain('Avg = 0.8389');
    expect(second).not.toContain('standard error');
    // The first two draws average 0.9 and 1.8 km, so their SD is 0.9 / √2 km.
    expect([...second.matchAll(/<dd[^>]*>([^<]+)<\/dd>/g)].map((m) => m[1])).toEqual([
        '0.4469 mi',
        '0.8389 mi',
        '+0.3920 mi',
        '0.3954 mi',
    ]);
});

test('manual additions run from one sample to ten thousand', () => {
    const html = renderDraws(0);
    expect([...html.matchAll(/>(Add [^<]+)<\/button>/g)].map((match) => match[1])).toEqual([
        'Add 1 sample',
        'Add 10',
        'Add 100',
        'Add 1K',
        'Add 10K',
    ]);
    expect(html).not.toContain('Show 100,000');
});

test('many samples keeps the count above the histogram and the summary below it', () => {
    const html = renderDraws(111);
    expect(html).not.toMatch(/<h3[^>]*>Sampling distribution/);
    expect(html).toContain('111 samples of 5');
    expect(html.indexOf('111 samples of 5')).toBeLessThan(html.indexOf('<canvas'));
    expect(html.indexOf('</figure>')).toBeGreaterThan(html.indexOf('<canvas'));
    expect(html.indexOf('Average of sample means')).toBeGreaterThan(html.indexOf('</figure>'));
});

test('the population starts open and can collapse below the summary from page three onward', () => {
    for (const step of [2, 3, 4]) {
        const html = renderDraws(1, step);
        expect(html).toMatch(/<details[^>]* open/);
        expect(html.indexOf('Average of sample means')).toBeGreaterThan(html.indexOf('</figure>'));
        expect(html.indexOf('<details')).toBeGreaterThan(html.indexOf('Average of sample means'));
        expect(html.slice(html.indexOf('<details'), html.indexOf('</details>'))).toContain('Population shape presets');
    }
    for (const step of [0, 1]) {
        const page = renderDraws(1, step);
        expect(page).toContain('Daily distance outdoors');
        expect(page).not.toContain('<details');
    }
});

test('the distribution waits for a draw and only the next page overlays the normal curve', () => {
    const distribution = renderDraws(111, 3);
    expect(distribution).toContain('Draw samples');
    expect(distribution).toContain('0 samples of 5');
    expect(distribution).not.toContain('Add 1 sample');
    expect(distribution).not.toContain('>Variance</button>');
    expect(distribution).not.toContain('>normal curve<');
    const normal = renderDraws(111, 4);
    expect(normal).toContain('normal curve');
    expect(normal).not.toContain('Draw samples');
    expect(normal).not.toContain('aria-label="Statistic"');
    expect(distribution).not.toContain('Miles east (+) and west (−) from home');
    expect(normal).toContain('Miles east (+) and west (−) from home');
    for (const page of [renderDraws(1, 1), renderDraws(1, 2), distribution, normal]) {
        expect(page).toContain('>20</button>');
        expect(page).not.toContain('>200</button>');
        expect(page).not.toContain('>500</button>');
        expect(page).toContain('>1K</button>');
    }
});

test('the east-west toggle is limited to the normal approximation step', () => {
    const normal = renderDraws(1, 4, 'mean', 2, true);
    expect(normal).toContain('μ = 0.466');
    expect(normal).toContain('normal curve');
    expect(normal).toContain('0.4660 mi');
    const many = renderDraws(1, 2, 'mean', 2, true);
    expect(many).not.toContain('Miles east (+) and west (−) from home');
    expect(many).toContain('μ = 0.4469');
});

test('maximum compares only the maxima of draws already shown with the population maximum', () => {
    const first = renderDraws(1, 2, 'maximum');
    expect(first).toContain('Population maximum = 3.7282');
    expect(first).toContain('Max of sample maxima = 1.3981');
    expect(first).toContain('Maximum of sample maxima');
    expect(first).toContain('>1.3981 mi</dd>');
    expect(renderDraws(0, 2, 'maximum')).not.toContain('Max of sample maxima =');
});

test('large samples still show several distinct distances under the normal approximation', () => {
    const plot = renderDraws(1, 4, 'mean', 1000).split('<canvas').at(-1)!;
    const ticks = [...plot.matchAll(/>([0-9.]+) mi<\/text>/g)].map((match) => match[1]);
    expect(new Set(ticks).size).toBeGreaterThanOrEqual(3);
});

test('the median plot and summary compare the median of all sample medians with the population', () => {
    expect(renderDraws(0, 2, 'median')).not.toContain('Median of sample medians =');
    // The first three medians are 0.5, 1.5 and 2.25 km. Their median is 1.5 km.
    const html = renderDraws(3, 2, 'median');
    expect(html).toContain('Population median = 0');
    expect(html).toContain('Median of sample medians = 0.9321');
    expect(html).toContain('>0.9321 mi</dd>');
    expect(html).toContain('>+0.9321 mi</dd>');
    expect(html).not.toContain('Average of sample medians');
    expect(renderDraws(100, 2, 'median')).toContain('Median of sample medians = 0.1553</text>');
    expect(renderDraws(10_000, 2, 'median')).toContain('Median of sample medians = 0</text>');
    expect(html).not.toContain('Avg =');
    expect(html.slice(0, html.indexOf('</figure>')).lastIndexOf('<circle')).toBeGreaterThan(
        html.indexOf('Population median = 0'),
    );
    for (const statistic of ['mean', 'variance', 'sd'] as const) {
        expect(renderDraws(100, 2, statistic)).toContain('Avg =');
    }
});

test('standard error compares two sample sizes and uncertainty adds a movable band', () => {
    const comparison = renderDraws(0, 5);
    expect(comparison.match(/<canvas/g)).toHaveLength(2);
    expect(comparison).toContain('4n = 20');
    expect(comparison).toContain('SD of sample means');
    expect(comparison).toContain('SE = σ/√5');
    expect(comparison).toContain('SE = σ/√20');
    const band = renderDraws(0, 6);
    expect(band.match(/<canvas/g)).toHaveLength(1);
    expect(band).toContain('Standard errors');
    expect(band).toContain('>1.96</button>');
    expect(band).toContain('Inside');
    expect(band).toContain('Outside');
    for (const html of [comparison, band]) {
        expect(html).toContain('μ ± 1 SE');
        expect(html).toMatch(/<details[^>]* open/);
    }
});
