import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { PValuesWalkthrough, village } from '@/components/concept/PValuesWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { SiteLayout } from '@/layouts/SiteLayout';
import { CAT_WEIGHTS, catDefaults, MAX_KM, parseCatState } from '@/lib/catSampling';
import { alternative, significanceLevel } from '@/lib/pValues';
import { parseSeed, randomSeed } from '@/lib/examples';
import type { ConceptPageProps } from '@/types/concept';

export default function PValues({ concept, content, exploration, previewingDraft }: ConceptPageProps) {
    const { url } = usePage();
    const [state, setState] = useState(() => {
        const saved = exploration?.state ?? catDefaults(url);
        const { weights, precisionSize, precisionSeed, uncertaintySeed, step } = parseCatState(saved);
        const nullMean = saved && typeof saved === 'object' && 'nullMean' in saved ? saved.nullMean : undefined;
        // In older shares, step 1 and step 2 both opened the calculation.
        const sampling =
            step === 1 && saved && typeof saved === 'object' && 'samplingStep' in saved && saved.samplingStep;
        return {
            weights: weights === CAT_WEIGHTS ? village : weights,
            precisionSize: Math.max(2, precisionSize),
            precisionSeed,
            alpha: significanceLevel(saved && typeof saved === 'object' && 'alpha' in saved ? saved.alpha : undefined),
            side: alternative(saved && typeof saved === 'object' && 'side' in saved ? saved.side : undefined),
            uncertaintySeed,
            nullMean: typeof nullMean === 'number' && nullMean >= 0 && nullMean <= MAX_KM ? nullMean : null,
            step: sampling ? 1 : step === 1 || step === 2 ? 2 : 0,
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
                actions={
                    <ShareButton
                        conceptSlug={concept.slug}
                        state={{ ...state, samplingStep: state.step === 1 }}
                        seed={seed}
                    />
                }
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
