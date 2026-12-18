import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import { CatSamplingWalkthrough } from '@/components/concept/CatSamplingWalkthrough';
import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { Stage } from '@/components/concept/Stage';
import { ShareButton } from '@/components/controls/ShareButton';
import { usePlayback } from '@/hooks/usePlayback';
import { SiteLayout } from '@/layouts/SiteLayout';
import { catDefaults, DRAWS, parseCatState } from '@/lib/catSampling';
import { parseSeed, randomSeed } from '@/lib/examples';
import type { ConceptPageProps } from '@/types/concept';

export default function CatSampling({ concept, content, exploration, previewingDraft }: ConceptPageProps) {
    const { url } = usePage();
    const [state, setState] = useState(() => parseCatState(exploration?.state ?? catDefaults(url)));
    const [seed, setSeed] = useState(() => (exploration ? parseSeed(exploration.seed) : randomSeed()));
    const playback = usePlayback(DRAWS, DRAWS, false, 4, state.count);
    const page = concept.simulations[0];
    // A draw size can now take five bytes including its separator. Keep
    // the existing history limit whenever it fits in the 8 KiB share.
    const history = state.drawSizes.slice(0, 2000);
    const drawSizes = history.length > 1400 && JSON.stringify(history).length > 7001 ? history.slice(0, 1400) : history;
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
                        state={{ ...state, drawSizes, count: playback.revealed }}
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
                    redraw={() => setSeed(randomSeed())}
                />
            </Stage>
        </SiteLayout>
    );
}
