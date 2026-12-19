import { usePage } from '@inertiajs/react';
import { type MouseEvent, type ReactNode, useEffect, useRef } from 'react';

import { SourceList } from '@/components/cite/Cite';
import { Select } from '@/components/controls/Select';
import { DifficultyLevel } from '@/components/site/DifficultyLevel';
import { lessonUrl } from '@/lib/lessonUrl';
import type { ReferenceId } from '@/lib/references';
import type { Concept, ConceptPageProps, ResolvedPage } from '@/types/concept';

import { EditText } from './EditText';
import { RelatedQuestions } from './RelatedQuestions';
import { InlineProse, Prose, type ProseSlots, extractReferenceIds } from './Prose';

export interface Step {
    // Short name for the step list, e.g. "One sighting".
    label: string;
    // Keep a published step URL stable when its sidebar label changes.
    anchor?: string;
    previousAnchor?: string | string[];
    level?: Concept['level'];
    title: ReactNode;
    body?: ReactNode;
    renderBody?: (markdown: string) => ReactNode;
    figure: ReactNode;
    controls?: ReactNode;
    // Sources for the step's claims, listed under Back and Next.
    sources?: ReferenceId[];
    // Optional CMS block key (defaults to `step-{index + 1}`) and live slot values.
    blockKey?: string;
    slots?: ProseSlots;
}

interface Props {
    steps: Step[];
    current: number;
    onChange: (step: number) => void;
    // Optional controls or context above the step heading.
    bar?: ReactNode;
    // Optional database-backed prose blocks for this page.
    content?: ResolvedPage;
}

// A step's anchor in the URL, from its label: "One sighting" is #one-sighting.
const anchorOf = (step: Step) =>
    step.anchor ??
    step.label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

// One idea at a time: a step's text, its figure, and Back and Next. On wide
// screens a numbered step list on the left jumps to any step; narrow screens
// use a dropdown. The URL's anchor names the current step, so a
// reload or a shared link opens the same step. A page with a sticky `bar` at the
// top of the step column sets --walkthrough-scroll-top to where a scrolled-to
// heading should stop, below the bar.
export function Walkthrough({ steps: rawSteps, current, onChange, bar, content }: Props) {
    const pageProps = usePage().props as Partial<ConceptPageProps>;
    const activeSimulation = pageProps.simulation ?? pageProps.concept?.simulations[0] ?? null;
    const resolvedContent = content ?? (activeSimulation ? pageProps.content?.[activeSimulation] : undefined);

    const levelOf = (step: Step) => step.level ?? pageProps.concept?.level ?? 'Beginner';

    const steps = resolvedContent
        ? rawSteps.map((step, i) => {
              const key = step.blockKey ?? `step-${i + 1}`;
              const block = resolvedContent.blocks[key];
              if (!block) return step;
              const cited = extractReferenceIds(block.body);
              return {
                  ...step,
                  anchor: anchorOf(step),
                  label: block.label || step.label,
                  title: <InlineProse text={block.title} slots={step.slots} />,
                  body: block.body ? (
                      step.renderBody ? (
                          step.renderBody(block.body)
                      ) : (
                          <Prose text={block.body} slots={step.slots} />
                      )
                  ) : (
                      step.body
                  ),
                  sources: cited.length > 0 ? cited : step.sources,
              };
          })
        : rawSteps;
    const step = steps[Math.min(current, steps.length - 1)];
    const index = steps.indexOf(step);
    const stepColumn = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const shown = useRef(index);

    const stepAt = (hash: string) => {
        const slug = hash.slice(1);
        return steps.findIndex(
            (s) =>
                anchorOf(s) === slug ||
                (Array.isArray(s.previousAnchor) ? s.previousAnchor.includes(slug) : s.previousAnchor === slug),
        );
    };

    // Follow links within this walkthrough like the step buttons, without reloading the simulation.
    const followStep = (event: MouseEvent<HTMLDivElement>) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target instanceof Element ? event.target.closest('a') : null;
        if (!link?.hash || !pageProps.concept || link.target || link.search || link.origin !== location.origin) return;
        if (link.pathname !== lessonUrl(pageProps.concept.slug, activeSimulation)) return;
        const named = stepAt(link.hash);
        if (named < 0) return;
        event.preventDefault();
        onChange(named);
    };

    const scrollToStep = () => {
        requestAnimationFrame(() => {
            // On mobile, bring the data strip and step picker into view with the heading.
            const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
            const target = inset ? stepColumn.current : heading.current;
            if (!target) return;
            const top = target.getBoundingClientRect().top;
            if (top < inset || top > window.innerHeight) target.scrollIntoView({ block: 'start' });
        });
    };

    // Open the step the URL names, and follow later edits to the anchor.
    useEffect(() => {
        const open = () => {
            const named = stepAt(window.location.hash);
            if (named < 0) return;
            const canonical = `#${anchorOf(steps[named])}`;
            if (window.location.hash !== canonical) window.history.replaceState(window.history.state, '', canonical);
            if (named !== shown.current) onChange(named);
        };
        open();
        window.addEventListener('hashchange', open);
        return () => window.removeEventListener('hashchange', open);
        // The steps' labels are fixed for a walkthrough.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Keep the anchor on the current step. Replacing the entry keeps Inertia's
    // page state, so Back still leaves the page instead of stepping through it.
    useEffect(() => {
        if (index === shown.current) return;
        shown.current = index;
        scrollToStep();
        window.history.replaceState(window.history.state, '', `#${anchorOf(step)}`);
    }, [index, step]);

    const single = steps.length === 1;
    // The step list is as wide as its longest label, from 13.5rem up to 18rem.
    return (
        <div
            className={
                single ? 'mx-auto w-full max-w-2xl' : 'lg:grid lg:grid-cols-[fit-content(18rem)_minmax(0,1fr)] lg:gap-8'
            }
        >
            {!single && (
                <nav aria-label="Steps" className="hidden min-w-[13.5rem] lg:block">
                    <ol className="sticky top-(--walkthrough-top,1.5rem) flex flex-col gap-1 border-r border-rule pr-4">
                        {steps.map((s, i) => (
                            <li key={anchorOf(s)} className="flex items-center">
                                <button
                                    type="button"
                                    onClick={() => onChange(i)}
                                    aria-current={i === index ? 'step' : undefined}
                                    className={`flex w-full items-start gap-2.5 rounded-xl px-2 py-1.5 text-left text-sm transition-colors motion-reduce:transition-none ${i === index ? 'bg-paper-2 font-semibold text-ink' : 'text-ink-2 hover:bg-paper-2/60 hover:text-ink'}`}
                                >
                                    <span
                                        className={`mt-px grid size-5 shrink-0 place-items-center rounded-full border-2 font-mono text-[10px] ${i === index ? 'border-ink bg-ink text-card' : i < index ? 'border-ink-3 text-ink-3' : 'border-rule text-ink-3'}`}
                                    >
                                        {i + 1}
                                    </span>
                                    <span className="flex-1 leading-snug">{s.label}</span>
                                    <span className="flex h-5 items-center">
                                        <DifficultyLevel level={levelOf(s)} compact />
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ol>
                </nav>
            )}

            <div ref={stepColumn} className="flex min-w-0 flex-col gap-7 max-lg:scroll-mt-4">
                {bar}
                <p className="sr-only" aria-live="polite">
                    Step {index + 1} of {steps.length}
                </p>
                {!single && (
                    <Select
                        label="Walkthrough step"
                        className="lg:hidden [&>select]:h-11 [&>select]:w-full [&>select]:truncate [&>select]:text-base"
                        value={String(index)}
                        options={steps.map((s, i) => ({ value: String(i), label: `${i + 1}. ${s.label}` }))}
                        onChange={(value) => onChange(Number(value))}
                    />
                )}
                <div className="flex flex-col gap-3" aria-live="polite">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                        <h2
                            ref={heading}
                            id={anchorOf(step)}
                            className="scroll-mt-(--walkthrough-scroll-top,1.5rem) text-2xl font-bold tracking-tight text-ink"
                        >
                            {step.title}
                            <EditText
                                blockKey={step.blockKey ?? 'step-' + (index + 1)}
                                field="step"
                                text={step.label}
                            />
                        </h2>
                        <DifficultyLevel level={levelOf(step)} />
                    </div>
                    <div
                        onClickCapture={followStep}
                        className={
                            step.renderBody
                                ? 'flex min-w-0 flex-col gap-4 text-[16px] leading-relaxed text-ink-2'
                                : 'flex max-w-2xl flex-col gap-4 text-[16px] leading-relaxed text-ink-2'
                        }
                    >
                        {step.body}
                    </div>
                </div>
                {step.controls && <div className="flex flex-wrap items-center gap-3">{step.controls}</div>}
                {step.figure}
                {index === steps.length - 1 && pageProps.concept && pageProps.topics && (
                    <RelatedQuestions current={pageProps.concept.slug} topics={pageProps.topics} />
                )}
                {!single && (
                    <div className="flex justify-between gap-3 border-t border-rule pt-6">
                        <button
                            type="button"
                            className="btn"
                            onClick={() => onChange(index - 1)}
                            disabled={index === 0}
                        >
                            Back
                        </button>
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => onChange(index + 1)}
                            disabled={index === steps.length - 1}
                        >
                            Next
                        </button>
                    </div>
                )}
                {step.sources && step.sources.length > 0 && (
                    <div className="mt-6">
                        <SourceList ids={step.sources} />
                    </div>
                )}
            </div>
        </div>
    );
}
