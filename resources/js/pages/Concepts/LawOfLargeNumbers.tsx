import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { LawOfLargeNumbersWalkthrough } from '@/components/concept/LawOfLargeNumbersWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { SiteLayout } from '@/layouts/SiteLayout';
import type { ConceptPageProps } from '@/types/concept';

export default function LawOfLargeNumbers({ concept, content, previewingDraft }: ConceptPageProps) {
    return (
        <SiteLayout>
            <ConceptHeader
                concept={concept}
                simulation="overview"
                pageContent={content?.overview}
                previewingDraft={previewingDraft}
                units={['cm']}
            />
            <Stage label={concept.title}>
                <LawOfLargeNumbersWalkthrough />
            </Stage>
        </SiteLayout>
    );
}
