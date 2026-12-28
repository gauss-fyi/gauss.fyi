import { useEffect, useState } from 'react';
import {
    CentralLimitWalkthrough,
    centralLimitState,
    randomPopulation,
} from '@/components/concept/CentralLimitWalkthrough';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { SiteLayout } from '@/layouts/SiteLayout';
import { parseSeed, randomSeed } from '@/lib/examples';
import type { ConceptPageProps } from '@/types/concept';

export default function CentralLimit({ concept, content, exploration, previewingDraft }: ConceptPageProps) {
    const page = concept.simulations[0];
    const [state, setState] = useState(() => centralLimitState(exploration?.state));
    const [seed, setSeed] = useState(() => parseSeed(exploration?.seed));

    useEffect(() => {
        if (!exploration) {
            setState((current) => ({ ...current, weights: randomPopulation(randomSeed()) }));
            setSeed(randomSeed());
        }
    }, [exploration]);

    return (
        <SiteLayout>
            <ConceptHeader
                concept={concept}
                simulation={page}
                pageContent={content?.[page]}
                previewingDraft={previewingDraft}
                actions={<ShareButton conceptSlug={concept.slug} state={state} seed={seed} />}
            />
            <Stage label={concept.title}>
                <CentralLimitWalkthrough
                    state={state}
                    seed={seed}
                    update={setState}
                    redraw={() => setSeed(randomSeed())}
                />
            </Stage>
        </SiteLayout>
    );
}
