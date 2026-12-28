import { lessonUrl } from '@/lib/lessonUrl';
import { Link } from '@inertiajs/react';
import type { Topic } from '@/types/concept';

// Every question in a group links to the others. Earlier groups take priority.
const groups = [
    ['sampling-distribution', 'confidence-intervals', 'p-values', 'degrees-of-freedom'],
    ['normal-distribution', 'normal-curve', 'normal-distributions-in-nature', 'sampling-distribution'],
    ['covariance', 'correlation', 'standard-deviation'],
    ['standard-deviation', 'degrees-of-freedom', 'sampling-distribution'],
    ['normal-distribution', 'sampling-distribution', 'confidence-intervals', 'p-values'],
    ['standard-deviation', 'normal-distributions-in-nature'],
    ['covariance', 'degrees-of-freedom'],
    ['correlation', 'p-values'],
    ['student-t', 'why-t-draft', 'degrees-of-freedom'],
    ['student-t', 'why-t-draft', 'confidence-intervals', 'p-values'],
    ['student-t', 'normal-distribution'],
    ['why-t-draft', 'sampling-distribution'],
    ['law-of-large-numbers', 'sampling-distribution', 'central-limit-theorem'],
    ['central-limit-theorem', 'confidence-intervals'],
    ['central-limit-theorem', 'binomial-distribution'],
    ['cauchy-distribution', 'central-limit-theorem', 'student-t'],
    ['central-limit-theorem', 'sampling-distribution', 'normal-distribution'],
    ['binomial-distribution', 'geometric-distribution', 'poisson-distribution'],
    ['binomial-distribution', 'beta-distribution', 'bayes-rule'],
    ['poisson-distribution', 'gamma-distribution', 'weibull-distribution'],
    ['gamma-distribution', 'chi-square-distribution', 'student-t'],
    ['chi-square-distribution', 'degrees-of-freedom', 'normal-distribution'],
    ['linear-regression', 'covariance', 'correlation'],
    ['linear-regression', 'degrees-of-freedom'],
    ['linear-regression', 'interaction-effects', 'marginalization'],
    ['logit', 'odds-ratio-collapsibility', 'marginalization'],
    ['logit', 'linear-regression'],
    ['bayes-rule', 'p-values'],
];

export function RelatedQuestions({ current, topics }: { current: string; topics: Topic[] }) {
    const related = new Set(groups.filter((group) => group.includes(current)).flat());
    related.delete(current);
    const questions = [...related]
        .map((slug) => topics.find((topic) => topic.slug === slug))
        .filter((topic) => topic !== undefined);
    if (!questions.length) return null;

    return (
        <nav aria-label="Related questions" className="border-t border-rule pt-5">
            <h3 className="mb-2 text-lg font-bold text-ink">Related questions</h3>
            <ul>
                {questions.map(({ slug, simulations, title }) => (
                    <li key={slug}>
                        <Link
                            href={lessonUrl(slug, simulations[0]?.slug)}
                            className="group flex min-h-11 items-center justify-between gap-4 rounded-lg py-2 leading-snug text-ink-2 hover:text-ink"
                        >
                            <span className="underline decoration-rule decoration-2 underline-offset-4 group-hover:decoration-ink">
                                {title}
                            </span>
                            <span aria-hidden="true" className="shrink-0 text-xl text-series-1">
                                →
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
