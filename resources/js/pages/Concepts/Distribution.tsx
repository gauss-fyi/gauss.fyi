import { ConceptHeader } from '@/components/concept/ConceptHeader';
import { ContinuousDistributionWalkthrough } from '@/components/concept/ContinuousDistributionWalkthrough';
import { DiscreteDistributionWalkthrough } from '@/components/concept/DiscreteDistributionWalkthrough';
import { Stage } from '@/components/concept/Stage';
import { SiteLayout } from '@/layouts/SiteLayout';
import type { ConceptPageProps } from '@/types/concept';

function Lesson({ slug }: { slug: string }) {
    const kind = slug.replace(/-distribution$/, '');
    switch (kind) {
        case 'binomial':
        case 'geometric':
        case 'poisson':
            return <DiscreteDistributionWalkthrough key={kind} kind={kind} />;
        case 'beta':
        case 'gamma':
        case 'chi-square':
        case 'cauchy':
        case 'weibull':
            return <ContinuousDistributionWalkthrough key={kind} kind={kind} />;
        default:
            throw new Error(`Unknown distribution: ${slug}`);
    }
}

export default function Distribution({ concept, content, previewingDraft }: ConceptPageProps) {
    const page = concept.simulations[0];
    return (
        <SiteLayout>
            <ConceptHeader
                concept={concept}
                simulation={page}
                pageContent={content?.[page]}
                previewingDraft={previewingDraft}
            />
            <Stage label={concept.title}>
                <Lesson slug={concept.slug} />
            </Stage>
        </SiteLayout>
    );
}
