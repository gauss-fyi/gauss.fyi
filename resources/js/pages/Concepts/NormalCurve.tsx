import { router } from '@inertiajs/react';
import { useCallback, useEffect, useState } from 'react';

import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { NormalCurveWalkthrough } from '@/components/concept/NormalCurveWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { SiteLayout } from '@/layouts/SiteLayout';
import { normalState, updateNormalState, type NormalState } from '@/lib/normalCurve';
import type { ConceptPageProps } from '@/types/concept';

// The page's one simulation, as named in its URL.
const SIMULATION = 'formula';

export default function NormalCurve({ concept, simulation, exploration, content, previewingDraft }: ConceptPageProps) {
    const [state, setState] = useState(() => normalState(exploration?.state));
    const update = useCallback(
        (change: Partial<NormalState>) => setState((current) => updateNormalState(current, change)),
        [],
    );

    // The bare concept URL settles on its simulation's URL.
    useEffect(() => {
        if (simulation || exploration) return;
        router.replace({
            url: `/concepts/${concept.slug}/${SIMULATION}${window.location.hash}`,
            props: (props) => ({ ...props, simulation: SIMULATION }),
            preserveState: true,
            preserveScroll: true,
        });
        // Runs once, on the first render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <SiteLayout>
            <ConceptHeader
                concept={concept}
                simulation={SIMULATION}
                pageContent={content?.[SIMULATION]}
                previewingDraft={previewingDraft}
                actions={<ShareButton conceptSlug={concept.slug} state={state} seed={0} />}
            />

            <Stage label="The normal density function">
                <NormalCurveWalkthrough state={state} update={update} />
            </Stage>
        </SiteLayout>
    );
}
