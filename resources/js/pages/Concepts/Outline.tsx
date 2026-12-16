import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { OutlineWalkthrough } from '@/components/concept/OutlineWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { SiteLayout } from '@/layouts/SiteLayout';
import type { ConceptPageProps } from '@/types/concept';

export default function Outline({ concept, simulation, content, previewingDraft }: ConceptPageProps) {
    const slug = simulation ?? concept.simulations[0];
    const page = content?.[slug];
    return (
        <SiteLayout>
            <ConceptHeader
                units={concept.slug === 'p-values' ? ['cm'] : undefined}
                concept={concept}
                simulation={slug}
                pageContent={page}
                previewingDraft={previewingDraft}
            />
            <Stage label={concept.title}>{page && <OutlineWalkthrough key={concept.slug} page={page} />}</Stage>
        </SiteLayout>
    );
}
