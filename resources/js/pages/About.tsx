import { ProductionCopy } from '@/components/concept/ProductionCopy';
import { Link, usePage } from '@inertiajs/react';

import { PangramCheck } from '@/components/concept/PangramCheck';
import { EditText } from '@/components/concept/EditText';
import { Prose } from '@/components/concept/Prose';
import { GaussPortrait } from '@/components/viz/GaussPortrait';
import { SiteLayout } from '@/layouts/SiteLayout';

interface Props {
    page: {
        has_draft: boolean;
        blocks: { key: string; title: string; body: string }[];
    };
    previewingDraft: boolean;
}

interface SharedProps {
    isEditor?: boolean;
}

const EDITOR_LINK = 'underline underline-offset-4 hover:text-series-1';

// What the site is, who made it, and the AI statement (/about#ai-statement). The
// text lives in the CMS: the first block's title is the page heading, and each
// later block is a section whose anchor is its key.
export default function About({ page, previewingDraft }: Props) {
    const { isEditor = false } = usePage().props as SharedProps;
    const [intro, ...sections] = page.blocks;

    return (
        <SiteLayout>
            <article className="relative flex max-w-2xl flex-col gap-5 text-[17px] leading-relaxed text-ink-2">
                {previewingDraft && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-series-4/50 bg-series-4/10 px-4 py-2.5 text-sm text-ink">
                        <span className="font-medium">
                            Previewing unpublished draft{page.has_draft ? '' : ' (matches published)'}
                        </span>
                        <div className="flex items-center gap-3 font-mono text-xs">
                            <Link href="/admin/concepts/site/about" className={EDITOR_LINK}>
                                Back to editor
                            </Link>
                            <Link href="/about" className={EDITOR_LINK}>
                                View published
                            </Link>
                        </div>
                    </div>
                )}
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <h1 className="text-4xl leading-[1.05] font-bold tracking-tight text-ink sm:text-5xl">
                        {intro?.title ?? 'About gauss.fyi'}
                        {intro && <EditText blockKey={intro.key} text={intro.title} field="title" />}
                    </h1>
                    {isEditor && (
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                            {!previewingDraft && (
                                <Link
                                    href="/admin/concepts/site/about"
                                    className="rounded-full border border-rule px-3 py-1 font-mono text-xs text-ink-2 hover:border-ink hover:text-ink"
                                >
                                    Edit page
                                </Link>
                            )}
                            <ProductionCopy editUrl="/admin/concepts/site/about" draft={previewingDraft} />
                            <PangramCheck editUrl="/admin/concepts/site/about" draft={previewingDraft} />
                        </div>
                    )}
                </div>
                {intro && <Prose blockKey={intro.key} text={intro.body} />}
                {/* Beside the text column on wide screens, under the intro on narrow ones. */}
                <figure className="flex flex-col items-center gap-1 self-center lg:absolute lg:top-2 lg:left-[calc(100%+4rem)]">
                    <div className="h-52 w-40">
                        <GaussPortrait />
                    </div>
                    <figcaption className="flex flex-col items-center font-mono text-xs whitespace-nowrap text-ink-3">
                        <span>Johann Carl Friedrich Gauss</span>
                        <span>(not historically accurate)</span>
                    </figcaption>
                </figure>
                {sections.map((section) => (
                    <section key={section.key} className="flex flex-col gap-5">
                        <h2 id={section.key} className="mt-4 scroll-mt-6 text-2xl font-bold tracking-tight text-ink">
                            {section.title}
                            <EditText blockKey={section.key} text={section.title} field="title" />
                        </h2>
                        <Prose blockKey={section.key} text={section.body} />
                    </section>
                ))}
            </article>
        </SiteLayout>
    );
}
