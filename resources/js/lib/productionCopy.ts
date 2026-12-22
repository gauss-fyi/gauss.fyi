import { diffArrays, diffWordsWithSpace } from 'diff';
import type { ResolvedBlock, ResolvedPage } from '@/types/concept';

type Copy =
    | { title: string; summary: string; page: ResolvedPage }
    | { blocks: { key: string; title: string; body: string }[] };
export interface Comparison {
    url: string;
    local: Copy;
    production: Copy | null;
}

export interface Difference {
    heading: string;
    production: string;
    local: string;
}

function blocks(copy: Copy): Map<string, ResolvedBlock> {
    if ('blocks' in copy) return new Map(copy.blocks.map((b) => [b.key, { ...b, label: '' }]));
    return new Map(
        Object.entries(copy.page.blocks).sort(
            ([a], [b]) =>
                Number(a.startsWith('inline-')) - Number(b.startsWith('inline-')) ||
                a.localeCompare(b, 'en', { numeric: true }),
        ),
    );
}

function paragraphs(body = '') {
    return body
        .split(/\r?\n\s*\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean);
}

export function differences(local: Copy, production: Copy): Difference[] {
    const changes: Difference[] = [];
    function compare(heading: string, live = '', here = '') {
        const parts = diffArrays(paragraphs(live), paragraphs(here));
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            if (!part.removed && !part.added) continue;
            const before = part.removed ? part.value : [];
            const after = part.added ? part.value : parts[i + 1]?.added ? parts[++i].value : [];
            if (before.length === after.length) {
                before.forEach((production, j) => changes.push({ heading, production, local: after[j] }));
            } else {
                changes.push({ heading, production: before.join('\n\n'), local: after.join('\n\n') });
            }
        }
    }
    if ('page' in local && 'page' in production) {
        compare('Series title', production.title, local.title);
        compare('Series summary', production.summary, local.summary);
        compare('Page title', production.page.title ?? '', local.page.title ?? '');
        compare('Page summary', production.page.summary ?? '', local.page.summary ?? '');
    }
    const here = blocks(local);
    const live = blocks(production);
    // Inserting a walkthrough step can renumber all the step keys after it.
    const matches = new Map<string, string>();
    for (const [key, block] of here) {
        if (!key.startsWith('step-') || !block.title) continue;
        const same = [...live].filter(([id, b]) => id.startsWith('step-') && b.title === block.title);
        if (same.length === 1 && [...here.values()].filter((b) => b.title === block.title).length === 1)
            matches.set(key, same[0][0]);
    }
    const reserved = new Set(matches.values());
    for (const [key, block] of here) {
        const id = matches.get(key) ?? key;
        const old = matches.has(key) || !reserved.has(id) ? live.get(id) : undefined;
        if (old) live.delete(id);
        const heading = block.label || block.title || key;
        if (!old) {
            changes.push({
                heading,
                production: '',
                local: key.startsWith('inline-') ? block.body : [block.title, block.body].join('\n\n'),
            });
            continue;
        }
        if (!key.startsWith('inline-')) {
            compare(heading + ' · Navigation', old.label, block.label);
            compare(heading + ' · Heading', old.title, block.title);
        }
        compare(heading, old.body, block.body);
    }
    for (const [key, block] of live) {
        changes.push({
            heading: block.label || block.title || key,
            production: key.startsWith('inline-') ? block.body : [block.title, block.body].join('\n\n'),
            local: '',
        });
    }
    return changes;
}

// Keep a repeated word in an appended sentence from hiding a deletion in the original sentence.
export function highlightedWords(production: string, local: string) {
    const boundary = /(?<=[.!?])(?=\s+[A-Z])/;
    const live = production.split(boundary);
    const here = local.split(boundary);
    if (live.length !== here.length && live[0].slice(0, 20) === here[0].slice(0, 20)) {
        const first = diffWordsWithSpace(live[0], here[0], { maxEditLength: 2000 });
        const rest = diffWordsWithSpace(live.slice(1).join(''), here.slice(1).join(''), { maxEditLength: 2000 });
        return first && rest && first.concat(rest);
    }
    return diffWordsWithSpace(production, local, { maxEditLength: 2000 });
}
