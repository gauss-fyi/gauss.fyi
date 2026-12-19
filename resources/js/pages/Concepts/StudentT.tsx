import { lessonUrl } from '@/lib/lessonUrl';
import { router } from '@inertiajs/react';
import { useCallback, useEffect, useState } from 'react';

import { randomSeed } from '@/lib/examples';
import { CatTWalkthrough } from '@/components/concept/CatTWalkthrough';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { StudentOverviewWalkthrough } from '@/components/concept/StudentOverviewWalkthrough';
import { StudentTWalkthrough } from '@/components/concept/StudentTWalkthrough';
import { WhyTDraftWalkthrough } from '@/components/concept/WhyTDraftWalkthrough';
import { WhyTWalkthrough } from '@/components/concept/WhyTWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { SiteLayout } from '@/layouts/SiteLayout';
import { parseStudentState, type StudentState } from '@/lib/studentT';
import type { ConceptPageProps } from '@/types/concept';

export default function StudentT({ concept, simulation, exploration, content, previewingDraft }: ConceptPageProps) {
    const saved = exploration?.state;
    const page = simulation ?? concept.simulations[0];
    const cats = page === 'cat-whiskers';
    const inference = page === 'sampling-error';
    const draft = concept.slug === 'why-t-draft';
    const Lesson = cats
        ? CatTWalkthrough
        : page === 'overview'
          ? StudentOverviewWalkthrough
          : draft
            ? WhyTDraftWalkthrough
            : inference
              ? WhyTWalkthrough
              : StudentTWalkthrough;
    const [state, setState] = useState(() => {
        const initial = parseStudentState(saved, inference, draft);
        if (cats) {
            initial.step = Math.min(initial.step, 1);
            if (!exploration) initial.seed = randomSeed();
        }
        return initial;
    });
    const update = useCallback(
        (change: Partial<StudentState>) => setState((current) => ({ ...current, ...change })),
        [],
    );

    // The bare concept URL settles on its simulation's URL.
    useEffect(() => {
        if (simulation || exploration) return;
        router.replace({
            url: lessonUrl(concept.slug, page) + window.location.hash,
            props: (props) => ({ ...props, simulation: page }),
            preserveState: true,
            preserveScroll: true,
        });
        // Runs once, on the first render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <SiteLayout>
            <ConceptHeader
                units={draft && state.step === 0 ? ['km'] : draft || cats ? ['cm'] : undefined}
                concept={concept}
                simulation={page}
                pageContent={content?.[page]}
                previewingDraft={previewingDraft}
                actions={
                    <ShareButton
                        conceptSlug={concept.slug}
                        state={concept.slug === 'why-t' ? { ...state, example: page } : state}
                        seed={state.seed}
                    />
                }
            />

            <Stage label={concept.title}>
                <div
                    className={
                        !cats && !inference && state.step === 1
                            ? 'max-[445px]:[&_.katex-display]:text-[3.75vw]'
                            : undefined
                    }
                >
                    <Lesson state={state} update={update} />
                </div>
            </Stage>
        </SiteLayout>
    );
}
