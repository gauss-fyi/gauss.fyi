import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

import { InlineEditor } from '@/components/concept/InlineEditor';
import { SiteFooter } from '@/components/site/SiteFooter';
import { ThemeSwitch } from '@/components/site/ThemeSwitch';
import { TopicsMenu } from '@/components/site/TopicsMenu';
import { Sketch, sketch } from '@/components/viz/rough';

// A tiny hand-drawn bell for the wordmark.
const BELL = Array.from({ length: 21 }, (_, i) => {
    const x = i * 1.5;
    return [x, 16 - 13 * Math.exp(-((x - 15) ** 2) / 30)] as [number, number];
});

// The server sets each page's title and other head tags (`laravel::head`).
export function SiteLayout({ children }: { children: ReactNode }) {
    return (
        <>
            <div className="paper flex min-h-screen flex-col">
                <header className="max-lg:sticky max-lg:top-0 max-lg:z-40 max-lg:h-(--site-bar-height) max-lg:border-b max-lg:border-rule max-lg:bg-card lg:pt-10">
                    <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 max-lg:h-full sm:px-6 lg:pl-18 xl:pl-6">
                        <TopicsMenu />
                        <Link
                            href="/"
                            className="flex shrink-0 items-center gap-1.5 text-xl font-bold tracking-tight text-ink max-[22rem]:text-lg max-lg:min-h-11"
                        >
                            <svg width="30" height="18" aria-hidden="true">
                                <Sketch
                                    drawable={sketch.curve(BELL, { strokeWidth: 2, roughness: 0.6 })}
                                    stroke="series-1"
                                />
                            </svg>
                            gauss.fyi
                        </Link>
                        <div className="ml-auto">
                            <ThemeSwitch />
                        </div>
                    </div>
                </header>
                <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-6 sm:px-6 lg:pt-8 lg:pb-10">
                    <InlineEditor>{children}</InlineEditor>
                </div>
                <SiteFooter />
            </div>
        </>
    );
}
