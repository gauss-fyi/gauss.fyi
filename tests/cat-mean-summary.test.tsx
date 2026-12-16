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
                        'step-3': { title: 'Shape', body: '{{shape}}' },
                    },
                },
            },
        },
    }),
}));

function renderDraws(revealed: number, step = 2, statistic: Statistic = 'mean') {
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
            state={parseCatState({ step, statistic })}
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
    expect(html).not.toContain('Sampling distribution');
    expect(html).toContain('111 samples of 5');
    expect(html.indexOf('111 samples of 5')).toBeLessThan(html.indexOf('<canvas'));
    expect(html.lastIndexOf('</figure>')).toBeGreaterThan(html.indexOf('<canvas'));
    expect(html.indexOf('Average of sample means')).toBeGreaterThan(html.lastIndexOf('</figure>'));
});

test('only page three collapses the population, below the draw controls', () => {
    const html = renderDraws(1);
    expect(html).toContain('<details');
    expect(html).not.toContain('<details open');
    expect(html.indexOf('Add 10K')).toBeLessThan(html.indexOf('<details'));
    expect(html.slice(html.indexOf('<details'), html.indexOf('</details>'))).toContain('Population shape presets');
    expect(html.indexOf('</details>')).toBeLessThan(html.indexOf('→ mean'));
    for (const step of [0, 1, 3]) {
        const page = renderDraws(1, step);
        expect(page).toContain('Daily distance outdoors');
        expect(page).not.toContain('<details');
    }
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
    expect(html.lastIndexOf('<circle')).toBeGreaterThan(html.indexOf('Population median = 0'));
    for (const statistic of ['mean', 'variance', 'sd'] as const) {
        expect(renderDraws(100, 2, statistic)).toContain('Avg =');
    }
});
