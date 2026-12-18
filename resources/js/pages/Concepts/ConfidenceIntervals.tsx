import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { ConfidenceIntervalsWalkthrough } from '@/components/concept/ConfidenceIntervalsWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { SiteLayout } from '@/layouts/SiteLayout';
import { catDefaults, parseCatState } from '@/lib/catSampling';
import { parseSeed, randomSeed } from '@/lib/examples';
import type { ConceptPageProps } from '@/types/concept';

export default function ConfidenceIntervals({ concept, content, exploration, previewingDraft }: ConceptPageProps) {
    const { url } = usePage();
    const [state, setState] = useState(() => {
        const saved = exploration?.state ?? catDefaults(url);
        const { weights, precisionSize, precisionSeed, precisionDraws, uncertaintySeed, step } = parseCatState(saved);
        const level = saved && typeof saved === 'object' && 'level' in saved ? saved.level : undefined;
        return {
            weights,
            precisionSize,
            precisionSeed,
            precisionDraws,
            uncertaintySeed,
            level: typeof level === 'number' && Number.isInteger(level) && level >= 1 && level <= 99 ? level : 95,
            step: step === 1 || step === 2 ? 1 : 0,
        };
    });
    const [seed] = useState(() => (exploration ? parseSeed(exploration.seed) : randomSeed()));
    return (
        <SiteLayout>
            <ConceptHeader
                units={['km']}
                concept={concept}
                simulation="mean"
                pageContent={content?.mean}
                previewingDraft={previewingDraft}
                actions={<ShareButton conceptSlug={concept.slug} state={state} seed={seed} />}
            />
            <Stage label={concept.title}>
                <ConfidenceIntervalsWalkthrough
                    state={state}
                    seed={seed}
                    update={(changes) => setState((current) => ({ ...current, ...changes }))}
                />
            </Stage>
        </SiteLayout>
    );
}
