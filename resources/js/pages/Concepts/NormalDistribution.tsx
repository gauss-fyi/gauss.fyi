import { useState } from 'react';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { NormalDistributionWalkthrough } from '@/components/concept/NormalDistributionWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { SiteLayout } from '@/layouts/SiteLayout';
import { areaState } from '@/lib/normalArea';
import type { ConceptPageProps } from '@/types/concept';

export default function NormalDistribution({
    concept,
    simulation,
    exploration,
    content,
    previewingDraft,
}: ConceptPageProps) {
    const [state, setState] = useState(() => areaState(exploration?.state));
    const slug = simulation ?? concept.simulations[0];
    return (
        <SiteLayout>
            <ConceptHeader
                concept={concept}
                simulation={slug}
                pageContent={content?.[slug]}
                previewingDraft={previewingDraft}
                actions={<ShareButton conceptSlug={concept.slug} state={state} seed={0} />}
            />
            <Stage label={concept.title}>
                <NormalDistributionWalkthrough
                    state={state}
                    update={(change) => setState((current) => ({ ...current, ...change }))}
                />
            </Stage>
        </SiteLayout>
    );
}
