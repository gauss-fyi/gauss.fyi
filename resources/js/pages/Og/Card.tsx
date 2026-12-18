import { ConceptIllustration } from '@/components/viz/ConceptIllustration';
import { ExampleIllustration } from '@/components/viz/ExampleIllustration';
import { GaussPortrait } from '@/components/viz/GaussPortrait';
import { Sketch, sketch } from '@/components/viz/rough';
import { EXAMPLES } from '@/lib/examples';
import type { Concept } from '@/types/concept';

// A 1200×630 sharing image. `npm run og:images` screenshots this page for
// every simulation in the sitemap, plus the site's own card.
interface Props {
    concept: Concept | null;
    simulation: string | null;
}

const BELL = Array.from({ length: 21 }, (_, i) => {
    const x = i * 1.5;
    return [x, 16 - 13 * Math.exp(-((x - 15) ** 2) / 30)] as [number, number];
});

export default function Card({ concept, simulation }: Props) {
    if (!concept) return <SiteCard />;

    const example = EXAMPLES.find((candidate) => candidate.id === simulation);
    const subtitle = example ? example.scenario : concept.summary;

    return (
        <div className="flex h-[630px] w-[1200px] items-center gap-16 overflow-hidden bg-paper px-20">
            <div className="flex w-[620px] flex-col gap-7">
                <div className="flex items-center gap-3 text-[34px] font-bold tracking-tight text-ink">
                    <svg width="56" height="34" viewBox="0 0 30 18" aria-hidden="true">
                        <Sketch drawable={sketch.curve(BELL, { strokeWidth: 2.4, roughness: 0.6 })} stroke="series-1" />
                    </svg>
                    gauss.fyi
                </div>
                {example && <div className="font-mono text-[26px] text-series-1">{example.title}</div>}
                <h1 className="text-[58px] leading-[1.05] font-bold tracking-tight text-ink">{concept.title}</h1>
                <p className="text-[26px] leading-snug text-ink-2">{subtitle}</p>
            </div>
            <div className="flex w-[420px] flex-col gap-8 rounded-[36px] bg-card px-8 py-10 shadow-[0_20px_50px_-24px_rgba(43,33,24,0.45)] [&_svg]:h-auto">
                {example && <ExampleIllustration id={example.id} />}
                <ConceptIllustration slug={example ? undefined : concept.slug} />
            </div>
        </div>
    );
}

// The site's own card: Gauss standing on the page, with the logo, name, and
// what the site is set beside him along his baseline.
function SiteCard() {
    return (
        <div className="flex h-[630px] w-[1200px] items-end gap-16 overflow-hidden bg-paper px-24 pb-20">
            <div className="h-[490px] w-[380px] shrink-0">
                <GaussPortrait />
            </div>
            <div className="flex flex-col gap-5 pb-2">
                <svg width="150" height="90" viewBox="0 0 30 18" aria-hidden="true">
                    <Sketch drawable={sketch.curve(BELL, { strokeWidth: 2.4, roughness: 0.6 })} stroke="series-1" />
                </svg>
                <div className="text-[110px] leading-none font-bold tracking-tight text-ink">gauss.fyi</div>
                <p className="w-[590px] text-[34px] leading-tight text-balance text-ink-2">
                    Learn statistics with fun, interactive walkthroughs and explanations.
                </p>
            </div>
        </div>
    );
}
