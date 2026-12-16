import { useState } from 'react';
import { CatSamplingWalkthrough } from '@/components/concept/CatSamplingWalkthrough';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { usePlayback } from '@/hooks/usePlayback';
import { SiteLayout } from '@/layouts/SiteLayout';
import { DRAWS, parseCatState } from '@/lib/catSampling';
import { parseSeed } from '@/lib/examples';
import type { ConceptPageProps } from '@/types/concept';

export default function CatSampling({ concept, content, exploration, previewingDraft }: ConceptPageProps) {
    const [state, setState] = useState(() => parseCatState(exploration?.state));
    const [seed, setSeed] = useState(() => parseSeed(exploration?.seed));
    const playback = usePlayback(DRAWS, DRAWS, false, 1, state.count);
    const page = concept.simulations[0];
    return (
        <SiteLayout>
            <ConceptHeader
                units={['km']}
                concept={concept}
                simulation={page}
                pageContent={content?.[page]}
                previewingDraft={previewingDraft}
                actions={
                    <ShareButton
                        conceptSlug={concept.slug}
                        // Keep shared explorations within the 8 KiB saved-state limit.
                        state={{ ...state, drawSizes: state.drawSizes.slice(0, 2000), count: playback.revealed }}
                        seed={seed}
                    />
                }
            />
            <Stage label={concept.title}>
                <CatSamplingWalkthrough
                    state={state}
                    seed={seed}
                    playback={playback}
                    update={(changes) => setState((current) => ({ ...current, ...changes }))}
                    redraw={() => setSeed((current) => (current + 1) >>> 0)}
                />
            </Stage>
        </SiteLayout>
    );
}
