import { lessonUrl } from '@/lib/lessonUrl';
import { Link } from '@inertiajs/react';
import type { Topic } from '@/types/concept';

// Pick follow-ups in reading order. The Questions menu supplies visible titles and destinations.
const followUps: Record<string, string[]> = {
    'sampling-distribution': ['normal-distribution', 'why-t', 'normal-curve', 'degrees-of-freedom'],
    'degrees-of-freedom': ['sampling-distribution', 'standard-deviation', 'why-t'],
    'standard-deviation': ['degrees-of-freedom', 'sampling-distribution', 'covariance'],
    'normal-distribution': ['normal-curve', 'normal-distributions-in-nature', 'sampling-distribution'],
    'normal-curve': [
        'normal-distribution',
        'normal-distributions-in-nature',
        'sampling-distribution',
        't-distribution',
    ],
    'normal-distributions-in-nature': ['normal-curve', 'sampling-distribution', 'standard-deviation'],
    'sampling-distributions': ['sampling-distribution', 'normal-curve', 'why-t'],
    'why-t': ['student-t', 'degrees-of-freedom', 't-distribution', 'sampling-distribution'],
    'student-t': ['t-distribution', 'why-t', 'normal-distribution'],
    't-distribution': ['student-t', 'why-t', 'normal-curve', 'degrees-of-freedom'],
    covariance: ['correlation', 'standard-deviation', 'linear-regression'],
    correlation: ['covariance', 'standard-deviation', 'linear-regression'],
    'linear-regression': ['covariance', 'interaction-effects', 'degrees-of-freedom'],
    'interaction-effects': ['linear-regression', 'marginalization'],
    logit: ['odds-ratio-collapsibility', 'linear-regression'],
    'odds-ratio-collapsibility': ['marginalization', 'logit'],
    marginalization: ['odds-ratio-collapsibility', 'interaction-effects'],
};

export function RelatedQuestions({ current, topics }: { current: string; topics: Topic[] }) {
    const questions = (followUps[current] ?? [])
        .map((slug) => topics.find((topic) => topic.slug === slug))
        .filter((topic) => topic !== undefined)
        .slice(0, 3);
    if (!questions.length) return null;

    return (
        <nav aria-label="Related questions" className="border-t border-rule pt-5">
            <h3 className="mb-2 text-lg font-bold text-ink">Related questions</h3>
            <ul>
                {questions.map(({ slug, simulations, title }) => (
                    <li key={slug}>
                        <Link
                            href={lessonUrl(slug, simulations.length === 1 ? simulations[0].slug : null)}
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
