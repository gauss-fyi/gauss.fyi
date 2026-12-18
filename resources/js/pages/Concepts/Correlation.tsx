import { useState } from 'react';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { CorrelationWalkthrough } from '@/components/concept/CorrelationWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { SiteLayout } from '@/layouts/SiteLayout';
import { correlationState, serializeCorrelation } from '@/lib/correlation';
import type { ConceptPageProps } from '@/types/concept';

export default function Correlation({ concept, exploration, content, previewingDraft }: ConceptPageProps) {
    const [state, setState] = useState(() => correlationState(exploration?.state));
    return (
        <SiteLayout>
            <ConceptHeader
                units={state.step === 3 || state.step === 4 ? ['cm', 'kg'] : state.step < 3 ? ['kg'] : undefined}
                concept={concept}
                simulation="pearson"
                pageContent={content?.pearson}
                previewingDraft={previewingDraft}
                actions={<ShareButton conceptSlug={concept.slug} state={serializeCorrelation(state)} seed={0} />}
            />
            <Stage label={concept.title}>
                <CorrelationWalkthrough
                    state={state}
                    update={(change) => setState((current) => ({ ...current, ...change }))}
                />
            </Stage>
        </SiteLayout>
    );
}
