import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';
import { CatSamplingWalkthrough } from '../resources/js/components/concept/CatSamplingWalkthrough';
import { parseCatState, type Statistic } from '../resources/js/lib/catSampling';

vi.mock('@inertiajs/react', () => ({
    Link: (props: React.ComponentProps<'a'>) => <a {...props} />,
    usePage: () => ({
        props: {
            simulation: 'sample-means',
            concept: { slug: 'sampling-distribution' },
            topics: [
                { slug: 'degrees-of-freedom', title: 'Why divide by n − 1?', simulations: [{ slug: 'free-values' }] },
                { slug: 'sampling-distribution', title: 'Current question', simulations: [{ slug: 'sample-means' }] },
                {
                    slug: 'normal-curve',
                    title: 'What is the formula for the normal distribution?',
                    simulations: [{ slug: 'formula' }],
                },
                {
                    slug: 'confidence-intervals',
                    title: 'What is a confidence interval?',
                    simulations: [{ slug: 'mean' }],
                },
                { slug: 'p-values', title: 'What is a p-value?', simulations: [{ slug: 'null-hypothesis' }] },
            ],
            content: {
                'sample-means': {
                    blocks: {
                        'step-1': { title: 'Population', body: '{{population}}' },
                        'step-2': { title: 'Taking a sample', body: '{{samples}}' },
                        'step-many-samples': { title: 'Many samples', body: '{{samples}}' },
                        'step-3': { title: 'Distribution', body: '{{shape}}' },
                        'step-standard-error': {
                            title: 'Standard error',
                            body: '{{samples}}\n\n### Calculating the standard error\n\n**{{populationSD}}** with {{catsPerSample}} per sample.\n\n{{seCalculation}}\n\n{{drawCount}} samples, SD **{{simulatedSD}}**.\n\n{{population}}\n\n{{fourfold}}',
                        },
                        'step-quantifying-uncertainty': {
                            title: 'Quantifying uncertainty',
                            body: '{{ranges}}\n\n{{coverage}}\n\n{{samples}}\n\n{{statistics}}\n\n{{standardError}}\n\n{{estimatedCurve}}\n\n{{proportions}}',
                        },
                        'step-normal-approximation': { title: 'Shape', body: '{{shape}}' },
                    },
                },
            },
        },
    }),
}));

function renderDraws(revealed: number, step = 2, statistic: Statistic = 'mean', n?: number, includeIndoor = false) {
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
            state={parseCatState({ step, statistic, manySize: n, n, includeIndoor })}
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
    const first = renderDraws(1, 2, 'mean', 5);
    expect(first).toContain('Avg = 2.1748');
    expect(first.match(/<dd[^>]*>—<\/dd>/g)).toHaveLength(1);
    const second = renderDraws(2, 2, 'mean', 5);
    expect(second).toContain('SD of sample means');
    expect(second).toContain('Avg = 2.5321');
    expect(second).not.toContain('standard error');
    // The first two draws average 3.5 and 4.65 km, so their SD is 1.15 / √2 km.
    expect([...second.matchAll(/<dd[^>]*>([^<]+)<\/dd>/g)].map((m) => m[1])).toEqual([
        '2.0562 mi',
        '2.5321 mi',
        '+0.4759 mi',
        '0.5053 mi',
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
    expect(html).toContain('111 samples of 20');
    expect(html.indexOf('111 samples of 20')).toBeLessThan(html.indexOf('<canvas'));
    expect(html.indexOf('</figure>')).toBeGreaterThan(html.indexOf('<canvas'));
    expect(html.indexOf('Average of sample means')).toBeGreaterThan(html.indexOf('</figure>'));
});

test('the population starts open and can collapse below the summary from page three onward', () => {
    for (const step of [2, 3, 4]) {
        const html = renderDraws(1, step);
        expect(html).toMatch(/<details[^>]* open/);
        expect(html.indexOf('Average of sample means')).toBeGreaterThan(html.indexOf('</figure>'));
        expect(html.indexOf('<details')).toBeGreaterThan(html.indexOf('Average of sample means'));
        expect(html.slice(html.indexOf('<details'), html.indexOf('</details>'))).toContain('Restore population');
    }
    for (const step of [0, 1]) {
        const page = renderDraws(1, step);
        expect(page).toContain('Daily distance outdoors');
        expect(page).not.toContain('<details');
    }
});

test('only the normal approximation and standard error have shape presets', () => {
    for (const step of [0, 1, 2, 3, 4, 5, 6]) {
        const html = renderDraws(1, step);
        for (const label of ['Flat', 'Two humps', 'One spike', 'LOL']) {
            expect(html.includes('>' + label + '</button>')).toBe(step === 4 || step === 5);
        }
        expect(html.includes('Restore population')).toBe(step !== 1 && step !== 6);
    }
});

test('the distribution waits for a draw and only the next page overlays the normal curve', () => {
    const distribution = renderDraws(111, 3);
    expect(distribution).toContain('Draw samples');
    expect(distribution).toContain('0 samples of 20');
    expect(distribution).not.toContain('Add 1 sample');
    expect(distribution).not.toContain('>Variance</button>');
    expect(distribution).not.toContain('>normal curve<');
    const normal = renderDraws(111, 4);
    expect(normal).toContain('normal curve');
    expect(normal).not.toContain('Draw samples');
    expect(normal).not.toContain('aria-label="Statistic"');
    expect(distribution).not.toContain('Include indoor cats');
    expect(normal).toContain('Include indoor cats');
    for (const page of [renderDraws(1, 1), renderDraws(1, 2), distribution, normal]) {
        expect(page).toContain('>20</button>');
        expect(page).not.toContain('>200</button>');
        expect(page).not.toContain('>500</button>');
        expect(page).toContain('>1K</button>');
    }
});

test('the normal approximation starts at 20 cats and respects a shared sample size of one', () => {
    expect(renderDraws(0, 4)).toContain('10,000 samples of 20');
    expect(renderDraws(0, 4, 'mean', 1)).toContain('10,000 samples of 1');
});

test('the indoor cat toggle is limited to the normal approximation step', () => {
    const normal = renderDraws(1, 4, 'mean', 2, true);
    expect(normal).toContain('μ = 0.8225');
    expect(normal).toContain('normal curve');
    expect(normal).toContain('0.8225 mi');
    const many = renderDraws(1, 2, 'mean', 2, true);
    expect(many).not.toContain('Include indoor cats');
    expect(many).toContain('μ = 2.0562');
});

test('maximum compares only the maxima of draws already shown with the population maximum', () => {
    const first = renderDraws(1, 2, 'maximum', 5);
    expect(first).toContain('Population maximum = 5.903');
    expect(first).toContain('Max of sample maxima = 3.4175');
    expect(first).toContain('Maximum of sample maxima');
    expect(first).toContain('>3.4175 mi</dd>');
    expect(renderDraws(0, 2, 'maximum')).not.toContain('Max of sample maxima =');
});

test('the normal comparison keeps the same distance ticks in the same positions for every sample size', () => {
    const ticks = (n: number, indoor = false) => {
        const plot = renderDraws(1, 4, 'mean', n, indoor).split('<canvas').at(-1)!.split('</svg>')[0];
        return [...plot.matchAll(/<text x="([^"]+)"[^>]*>(-?[0-9.]+) mi<\/text>/g)].map(([, x, label]) => [x, label]);
    };
    const initial = ticks(20);
    expect(initial.map(([, label]) => label)).toEqual(['-1', '0', '1', '2', '3', '4', '5', '6']);
    for (const size of [1, 2, 5, 10, 30, 100, 1000]) {
        expect(ticks(size)).toEqual(initial);
        expect(ticks(size, true)).toEqual(initial);
    }
});

test('the median plot and summary compare the median of all sample medians with the population', () => {
    expect(renderDraws(0, 2, 'median', 5)).not.toContain('Median of sample medians =');
    // The first three medians are 3.75, 4.75 and 5.25 km. Their median is 4.75 km.
    const html = renderDraws(3, 2, 'median', 5);
    expect(html).toContain('Population median = 1.8641');
    expect(html).toContain('Median of sample medians = 2.9515');
    expect(html).toContain('>2.9515 mi</dd>');
    expect(html).toContain('>+1.0874 mi</dd>');
    expect(html).not.toContain('Average of sample medians');
    expect(renderDraws(100, 2, 'median', 5)).toContain('Median of sample medians = 2.0195</text>');
    expect(renderDraws(10_000, 2, 'median', 5)).toContain('Median of sample medians = 1.8641</text>');
    expect(html).not.toContain('Avg =');
    expect(html.slice(0, html.indexOf('</figure>')).lastIndexOf('<circle')).toBeGreaterThan(
        html.indexOf('Population median = 1.8641'),
    );
    for (const statistic of ['mean', 'variance', 'sd'] as const) {
        expect(renderDraws(100, 2, statistic)).toContain('Avg =');
    }
});

test('standard error shows one unshaded SE bracket and the population formula', () => {
    const html = renderDraws(0, 5);
    expect(html).toContain('Calculating the standard error');
    expect(html).toContain('1.0027 mi');
    expect(html).toContain('20 cats per sample');
    expect(html.indexOf('Calculating the standard error')).toBeGreaterThan(html.indexOf('</figure>'));
    expect(html).toContain(String.raw`\frac{\sigma}{\sqrt{n}}`);
    expect(html).toContain(String.raw`\sqrt{20}`);
    expect(html).toContain('>1 mi</text>');
    expect(html).toContain('>3 mi</text>');
    expect(html).toContain('>1 SE = 0.2242 mi</text>');
    expect(html).toContain('>μ = 2.0562 mi</text>');
    expect(html).not.toContain('Means inside');
    const plot = html.split('<canvas').at(-1)!.split('</svg>')[0];
    expect(plot).not.toMatch(/fill="transparent"|fill-series-1 opacity-10|≈68%/);
    expect(plot.match(/stroke-dasharray="0.5 4"/g)).toHaveLength(1);
});

test('normal coverage comes before estimating uncertainty from a single sample', () => {
    const html = renderDraws(0, 6);
    expect(html.match(/<canvas/g)).toHaveLength(1);
    expect(html).toContain('Means inside');
    expect(html).toContain('Difference = observed');
    expect(html.indexOf('Means inside')).toBeLessThan(html.indexOf('Draw another sample'));
    const plot = html.split('<canvas').at(-1)!.split('</svg>')[0];
    expect(plot).toContain('>±1 SE (≈68%)</text>');
    expect(plot).toContain('>±2 SE (≈95%)</text>');
    expect(plot).toContain('>±2.576 SE (≈99%)</text>');
    expect(plot.match(/stroke-dasharray="0.5 4"/g)).toHaveLength(6);
    expect(html).toContain('Draw another sample');
    expect(html).toContain('Each orange dot represents one sampled cat.');
    expect(html).not.toMatch(/Drag across the graph|Population shape presets|role="slider"/);
    expect(html).toContain(String.raw`\bar{x} =</annotation>`);
    expect(html).toContain('s =</annotation>');
    expect(html).toContain('Sample SD');
    expect(html).toContain('Distance for cat 10');
    expect(html.split('aria-label="Related questions"')[0]).not.toMatch(
        /confidence interval|p-value|hypothesized mean/i,
    );
    expect(html).toContain('These percentages describe the fitted normal curve.');
    expect(html).toContain('>Area</th>');
    expect(html).toContain('our sample mean could differ from the population mean');
    expect(html).toContain(String.raw`\frac{s}{\sqrt{n}}`);
    expect(html.match(/Estimated normal curve/g)).toHaveLength(2);
    for (const pct of ['68.27%', '95.45%', '99.00%']) expect(html).toContain(pct);
});

test('only the last step links to available follow-ups in the chosen order', () => {
    expect(renderDraws(0, 5)).not.toContain('Related questions');
    const html = renderDraws(0, 6);
    const nav = html.split('aria-label="Related questions"')[1].split('</nav>')[0];
    expect(nav.match(/href="[^"]+"/g)).toEqual([
        'href="/concepts/confidence-intervals"',
        'href="/concepts/p-values"',
        'href="/concepts/degrees-of-freedom/free-values"',
        'href="/concepts/normal-distribution/formula"',
    ]);
    expect(nav).toContain('What is a confidence interval?');
    expect(nav).toContain('What is a p-value?');
    expect(nav).toContain('What is the formula for the normal distribution?');
    expect(nav).toContain('Why divide by n − 1?');
});
