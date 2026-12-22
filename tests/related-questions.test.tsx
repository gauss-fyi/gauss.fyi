import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';
import { RelatedQuestions } from '../resources/js/components/concept/RelatedQuestions';
import { lessonUrl } from '../resources/js/lib/lessonUrl';
import type { Topic } from '../resources/js/types/concept';

vi.mock('@inertiajs/react', () => ({
    Link: (props: React.ComponentProps<'a'>) => <a {...props} />,
}));

const topics: Topic[] = [
    ['standard-deviation', 'spread'],
    ['covariance', 'paired-data'],
    ['correlation', 'pearson'],
    ['degrees-of-freedom', 'free-values'],
    ['normal-distribution', 'bell-curve'],
    ['sampling-distribution', 'sample-means'],
    ['confidence-intervals', 'mean'],
    ['p-values', 'null-hypothesis'],
    ['normal-curve', 'formula'],
    ['central-limit-theorem', 'sample-means'],
    ['when-the-clt-fails', 'examples'],
    ['student-t', 'overview'],
    ['why-t-draft', 'sampling-error'],
    ['binomial-distribution', 'overview'],
    ['geometric-distribution', 'overview'],
    ['poisson-distribution', 'overview'],
    ['gamma-distribution', 'overview'],
    ['chi-square-distribution', 'overview'],
    ['beta-distribution', 'overview'],
    ['weibull-distribution', 'overview'],
    ['cauchy-distribution', 'overview'],
    ['normal-distributions-in-nature', 'genetics', 'measurement', 'diffusion'],
].map(([slug, ...pages]) => ({ slug, title: slug, simulations: pages.map((page) => ({ slug: page, label: page })) }));

function links(current: string, visible = topics) {
    const html = renderToStaticMarkup(<RelatedQuestions current={current} topics={visible} />);
    return [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
}

test('every public question links to related questions that link back, without repeats or self-links', () => {
    const byPath = new Map(
        topics.map((topic) => [lessonUrl(topic.slug, topic.simulations[0].slug), links(topic.slug)]),
    );
    for (const [source, targets] of byPath) {
        expect(targets.length).toBeGreaterThan(0);
        expect(new Set(targets).size).toBe(targets.length);
        expect(targets).not.toContain(source);
        for (const target of targets) expect(byPath.get(target)).toContain(source);
    }
});

test('the inference lessons link directly to each other and omit hidden questions', () => {
    expect(links('confidence-intervals').slice(0, 2)).toEqual([
        '/concepts/sampling-distribution/sample-means',
        '/concepts/p-values',
    ]);
    expect(links('p-values').slice(0, 2)).toEqual([
        '/concepts/sampling-distribution/sample-means',
        '/concepts/confidence-intervals',
    ]);
    const subset = topics.filter(({ slug }) => slug === 'p-values' || slug === 'confidence-intervals');
    expect(links('p-values', subset)).toEqual(['/concepts/confidence-intervals']);
    expect(links('p-values', [])).toEqual([]);
});

test('the normal distribution links to the formula and the first nature example at their canonical URLs', () => {
    expect(links('normal-distribution').slice(0, 2)).toEqual([
        '/concepts/normal-distribution/formula',
        '/concepts/normal-distributions-in-nature/genetics',
    ]);
});
