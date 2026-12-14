import { usePage } from '@inertiajs/react';
import { type ReactNode, useEffect, useRef } from 'react';

import { SourceList } from '@/components/cite/Cite';
import { DifficultyLevel } from '@/components/site/DifficultyLevel';
import type { ReferenceId } from '@/lib/references';
import type { Concept, ConceptPageProps, ResolvedPage } from '@/types/concept';

import { EditText } from './EditText';
import { LessonText } from './LessonText';
import { InlineProse, Prose, type ProseSlots, extractReferenceIds } from './Prose';

export interface Step {
    // Short name for the step list, e.g. "One sighting".
    label: string;
    // Keep a published step URL stable when its sidebar label changes.
    anchor?: string;
    level?: Concept['level'];
    title: ReactNode;
    body: ReactNode;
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
    // A sticky bar at the top of the step column, such as a ContextBar.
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
// show a row of dots instead. The URL's anchor names the current step, so a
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
              const label = resolvedContent.blocks['inline-label-' + key]?.body;
              if (!block) return label ? { ...step, anchor: anchorOf(step), label } : step;
              const cited = extractReferenceIds(block.body);
              return {
                  ...step,
                  anchor: anchorOf(step),
                  label: block.label || step.label,
                  title: block.title ? (
                      <>
                          <InlineProse text={block.title} slots={step.slots} />
                          <EditText blockKey={key} field="title" text={block.title} slots={step.slots} />
                      </>
                  ) : (
                      step.title
                  ),
                  body: block.body ? <Prose blockKey={key} text={block.body} slots={step.slots} /> : step.body,
                  sources: cited.length > 0 ? cited : step.sources,
              };
          })
        : rawSteps;
    const editLabel = (i: number) => {
        const key = rawSteps[i].blockKey ?? `step-${i + 1}`;
        const block = resolvedContent?.blocks[key];
        const fallback = 'inline-label-' + key;
        return block ? (
            <EditText blockKey={key} field="label" text={block.label} />
        ) : (
            <EditText
                blockKey={fallback}
                field="body"
                text={steps[i].label}
                previous={resolvedContent?.blocks[fallback]?.body ?? null}
            />
        );
    };

    const step = steps[Math.min(current, steps.length - 1)];
    const index = steps.indexOf(step);
    const stepColumn = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const shown = useRef(index);

    const stepAt = (hash: string) => steps.findIndex((s) => `#${anchorOf(s)}` === hash);

    const scrollToStep = () => {
        requestAnimationFrame(() => {
            // On mobile, bring the data strip and progress dots into view with the heading.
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
            if (named >= 0 && named !== shown.current) onChange(named);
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

    // The step list is as wide as its longest label, from 13.5rem up to 18rem.
    return (
        <div className="lg:grid lg:grid-cols-[fit-content(18rem)_minmax(0,1fr)] lg:gap-8">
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
                            {editLabel(i)}
                        </li>
                    ))}
                </ol>
            </nav>

            <div ref={stepColumn} className="flex min-w-0 flex-col gap-7 max-lg:scroll-mt-4">
                {bar}
                <p className="sr-only" aria-live="polite">
                    Step {index + 1} of {steps.length}
                </p>
                <div className="flex gap-1.5 lg:hidden" aria-hidden="true">
                    {steps.map((s, i) => (
                        <span
                            key={anchorOf(s)}
                            className={`h-1.5 rounded-full transition-all motion-reduce:transition-none ${i === index ? 'w-6 bg-ink' : i < index ? 'w-3 bg-ink-3' : 'w-3 bg-rule'}`}
                        />
                    ))}
                </div>
                <div className="flex flex-col gap-3" aria-live="polite">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                        <h2
                            ref={heading}
                            id={anchorOf(step)}
                            className="scroll-mt-(--walkthrough-scroll-top,1.5rem) text-2xl font-bold tracking-tight text-ink"
                        >
                            {typeof step.title === 'string' ? (
                                <LessonText as="span" name={`heading-${step.blockKey ?? 'step-' + (index + 1)}`}>
                                    {step.title}
                                </LessonText>
                            ) : (
                                step.title
                            )}
                        </h2>
                        <DifficultyLevel level={levelOf(step)} />
                    </div>
                    <div className="flex max-w-2xl flex-col gap-4 text-[16px] leading-relaxed text-ink-2">
                        {step.body}
                    </div>
                </div>
                {step.controls && <div className="flex flex-wrap items-center gap-3">{step.controls}</div>}
                {step.figure}
                <div className="flex justify-between gap-3 border-t border-rule pt-6">
                    <button type="button" className="btn" onClick={() => onChange(index - 1)} disabled={index === 0}>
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
                {step.sources && step.sources.length > 0 && (
                    <div className="mt-6">
                        <SourceList ids={step.sources} />
                    </div>
                )}
            </div>
        </div>
    );
}
