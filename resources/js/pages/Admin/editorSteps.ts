export interface EditableBlock {
    position: number;
    block_key: string;
    label: string;
    title: string;
    body: string;
    slots: string[];
    saved_label: string;
    saved_title: string;
    saved_body: string;
    published_label: string;
    published_title: string;
    published_body: string;
}

export interface ContentBlockRecord {
    id: number | null;
    concept_page_id: number;
    block_key: string;
    position: number;
    label: string;
    title: string;
    body: string;
    draft_label: string | null;
    draft_title: string | null;
    draft_body: string | null;
    slots: string[];
    has_draft: boolean;
    updated_at: string;
}

export const toEditableBlocks = (records: ContentBlockRecord[]): EditableBlock[] =>
    records.map((block) => {
        const label = block.draft_label ?? block.label;
        const title = block.draft_title ?? block.title;
        const body = block.draft_body ?? block.body;
        return {
            block_key: block.block_key,
            position: block.position,
            label,
            title,
            body,
            slots: block.slots,
            saved_label: label,
            saved_title: title,
            saved_body: body,
            published_label: block.label,
            published_title: block.title,
            published_body: block.body,
        };
    });

export const isUnsaved = (block: EditableBlock) =>
    block.label !== block.saved_label || block.title !== block.saved_title || block.body !== block.saved_body;

// Keep source offsets so a passage copied from the plain-text report can be
// selected in the Markdown editor, including links and emphasis inside it.
export type ExampleValues = string[] | Record<string, string>;

function searchText(source: string, values?: ExampleValues) {
    let text = '';
    const offsets: number[] = [];
    for (const match of source.matchAll(/\]\([^)]+\)|\[@[^\]]+\]|\{\{\s*([\w.-]+)\s*\}\}|[\p{L}\p{N}]+/gu)) {
        if (match[0].startsWith(']') || match[0].startsWith('[')) continue;
        const slot = match[1];
        const example = Array.isArray(values) ? values[Number(slot?.slice(5)) - 1] : values?.[slot];
        const word = slot ? (example ? searchText(example).text : '') : match[0].toLowerCase();
        if (!word) continue;
        if (text) {
            text += ' ';
            offsets.push(match.index - 1);
        }
        text += word;
        for (let i = 0; i < word.length; i++) offsets.push(match.index + (slot ? 0 : i));
    }
    return { text, offsets };
}

export function passageRange(source: string, query: string, values?: ExampleValues) {
    if (!query) return;
    const exact = source.toLowerCase().indexOf(query.toLowerCase());
    if (exact >= 0) return { start: exact, end: exact + query.length };
    const needle = searchText(query).text;
    if (!needle) return;
    const { text, offsets } = searchText(source, values);
    const index = text.indexOf(needle);
    if (index < 0) return;
    const last = offsets[index + needle.length - 1];
    const end = source.startsWith('{{', last) ? source.indexOf('}}', last) + 2 : last + 1;
    return { start: offsets[index], end };
}

// The report places adjacent captions together, including alternatives that
// cannot be visible at the same time. Keep edits in their original fields.
export function captionMatches(blocks: EditableBlock[], query: string, examples: Record<string, ExampleValues> = {}) {
    const matches = new Map<string, string>();
    if (!query) return matches;
    const needle = searchText(query).text;
    if (!needle) return matches;
    let report = '';
    const captions = blocks
        .filter((b) => b.block_key.startsWith('inline-'))
        .map(({ block_key, saved_body }) => {
            const text = searchText(saved_body, examples[block_key]).text;
            if (report && text) report += ' ';
            const start = report.length;
            report += text;
            return { key: block_key, start, end: report.length };
        });
    const start = report.indexOf(needle);
    if (start < 0) return matches;
    const end = start + needle.length;
    if (captions.some((caption) => start >= caption.start && end <= caption.end)) return matches;
    for (const caption of captions) {
        const part = report.slice(Math.max(start, caption.start), Math.min(end, caption.end));
        if (part) matches.set(caption.key, part);
    }
    return matches;
}
