import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { PValuesWalkthrough, village } from '@/components/concept/PValuesWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { SiteLayout } from '@/layouts/SiteLayout';
import { CAT_WEIGHTS, catDefaults, MAX_KM, parseCatState } from '@/lib/catSampling';
import { parseSeed, randomSeed } from '@/lib/examples';
import type { ConceptPageProps } from '@/types/concept';

export default function PValues({ concept, content, exploration, previewingDraft }: ConceptPageProps) {
    const { url } = usePage();
    const [state, setState] = useState(() => {
        const saved = exploration?.state ?? catDefaults(url);
        const { weights, precisionSize, precisionSeed, uncertaintySeed, step } = parseCatState(saved);
        const nullMean = saved && typeof saved === 'object' && 'nullMean' in saved ? saved.nullMean : undefined;
        return {
            weights: weights === CAT_WEIGHTS ? village : weights,
            precisionSize: Math.max(2, precisionSize),
            precisionSeed,
            // A reproducible first sample (about 2.3 miles at n = 20) also keeps SSR and hydration in sync.
            uncertaintySeed: uncertaintySeed < 0 && !exploration ? 131 : uncertaintySeed,
            nullMean: typeof nullMean === 'number' && nullMean >= 0 && nullMean <= MAX_KM ? nullMean : null,
            step: step === 1 || step === 2 ? 1 : 0,
        };
    });
    const [seed] = useState(() => (exploration ? parseSeed(exploration.seed) : randomSeed()));
    return (
        <SiteLayout>
            <ConceptHeader
                units={['km']}
                concept={concept}
                simulation="null-hypothesis"
                pageContent={content?.['null-hypothesis']}
                previewingDraft={previewingDraft}
                actions={<ShareButton conceptSlug={concept.slug} state={state} seed={seed} />}
            />
            <Stage label={concept.title}>
                <PValuesWalkthrough
                    state={state}
                    seed={seed}
                    update={(changes) => setState((current) => ({ ...current, ...changes }))}
                />
            </Stage>
        </SiteLayout>
    );
}
