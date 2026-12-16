import { useState } from 'react';
import type { ResolvedPage } from '@/types/concept';
import { Walkthrough } from './Walkthrough';

export function OutlineWalkthrough({ page }: { page: ResolvedPage }) {
    const [current, setCurrent] = useState(0);
    const steps = Object.entries(page.blocks)
        .filter(([key]) => key.startsWith('step-'))
        .sort(([a], [b]) => Number(a.slice(5)) - Number(b.slice(5)))
        .map(([key, block]) => ({
            blockKey: key,
            anchor: key,
            label: block.label,
            title: block.title,
            figure: null,
        }));

    return steps.length > 0 ? (
        <Walkthrough steps={steps} current={current} onChange={setCurrent} content={page} />
    ) : null;
}
