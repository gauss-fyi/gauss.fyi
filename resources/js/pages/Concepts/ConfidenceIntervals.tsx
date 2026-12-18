import { useState } from 'react';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { ConfidenceIntervalsWalkthrough } from '@/components/concept/ConfidenceIntervalsWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { SiteLayout } from '@/layouts/SiteLayout';
import { parseCatState } from '@/lib/catSampling';
import { parseSeed, randomSeed } from '@/lib/examples';
import type { ConceptPageProps } from '@/types/concept';

export default function ConfidenceIntervals({ concept, content, exploration, previewingDraft }: ConceptPageProps) {
    const [state, setState] = useState(() => {
        const { weights, precisionSize, precisionSeed, precisionDraws, step } = parseCatState(exploration?.state);
        return { weights, precisionSize, precisionSeed, precisionDraws, step: step <= 2 ? step : 0 };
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
