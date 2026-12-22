import { useState } from 'react';
import { CentralLimitCasesWalkthrough } from '@/components/concept/CentralLimitCasesWalkthrough';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { SiteLayout } from '@/layouts/SiteLayout';
import { caseState } from '@/lib/centralLimitCases';
import { parseSeed, randomSeed } from '@/lib/examples';
import type { ConceptPageProps } from '@/types/concept';

export default function CentralLimitCases({ concept, content, exploration, previewingDraft }: ConceptPageProps) {
    const [state, setState] = useState(() => caseState(exploration?.state));
    const [seed, setSeed] = useState(() => parseSeed(exploration?.seed));
    return (
        <SiteLayout>
            <ConceptHeader
                concept={concept}
                simulation="examples"
                pageContent={content?.examples}
                previewingDraft={previewingDraft}
                actions={<ShareButton conceptSlug={concept.slug} state={state} seed={seed} />}
            />
            <Stage label={concept.title}>
                <CentralLimitCasesWalkthrough
                    state={state}
                    seed={seed}
                    update={(patch) => setState((previous) => ({ ...previous, ...patch }))}
                    redraw={() => setSeed(randomSeed())}
                />
            </Stage>
        </SiteLayout>
    );
}
