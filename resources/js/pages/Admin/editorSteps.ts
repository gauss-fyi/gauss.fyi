import layouts from '../../../lesson-steps.json';

export interface EditableBlock {
    parts?: Part[];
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

type TextPart = { key: string; prefix?: string; values?: string[] };
type Part = TextPart | { slot: string; tex?: string };
type Layout = { stepCount: number; steps: { key: string; body: Part[] }[] };

export function lessonLayout(path: string): Layout | undefined {
    return (layouts as Record<string, Layout>)[path];
}

const token = (name: string) => '{{' + name + '}}';
const live = /\{\{\s*([\w.-]+)\s*\}\}/g;

// Each popup numbers its own values from 1. Give them distinct names in the
// combined document so a moved paragraph can't silently pick up another value.
function markdown(parts: Part[], read: (key: string) => string) {
    return parts
        .map((part) => {
            if ('slot' in part) return token(part.slot);
            const text = read(part.key).replace(live, (match, name) => {
                const alias = part.values?.[Number(name.slice(5)) - 1];
                return alias ? token(alias) : match;
            });
            return (part.prefix ?? '') + text;
        })
        .filter(Boolean)
        .join('\n\n');
}

// The small records remain the unit of publication and revision history.
// Only the full-page editor needs a step-shaped view of them.
export function assembleSteps(path: string, records: EditableBlock[]): EditableBlock[] {
    const layout = lessonLayout(path);
    if (!layout?.steps.length) return records;
    const remaining = new Map(records.map((record) => [record.block_key, record]));
    const result: EditableBlock[] = [];
    for (const { key, body: parts } of layout.steps) {
        const labelKey = 'inline-label-' + key;
        const titleKey = 'inline-heading-' + key;
        const keys = [labelKey, titleKey, ...parts.flatMap((p) => ('key' in p ? [p.key] : []))];
        if (remaining.has(key) || keys.some((k) => !remaining.has(k))) continue;
        const label = remaining.get(labelKey)!;
        const title = remaining.get(titleKey)!;
        const body = markdown(parts, (k) => remaining.get(k)!.body);
        result.push({
            position: result.length,
            block_key: key,
            parts,
            label: label.body,
            title: title.body,
            body,
            saved_label: label.body,
            saved_title: title.body,
            saved_body: body,
            published_label: label.published_body,
            published_title: title.published_body,
            published_body: markdown(parts, (k) => remaining.get(k)!.published_body),
            slots: parts.flatMap((p) => ('slot' in p ? [p.slot] : (p.values ?? []))),
        });
        for (const k of keys) remaining.delete(k);
    }
    return [...result, ...remaining.values()];
}

export function changedFields(edits: EditableBlock[], records: EditableBlock[]): EditableBlock[] {
    const fields = new Map(records.map((record) => [record.block_key, record]));
    const changes: EditableBlock[] = [];
    function save(key: string, text: string) {
        const field = fields.get(key)!;
        if (text !== field.saved_body) changes.push({ ...field, body: text });
    }
    for (const edit of edits) {
        if (!edit.parts) {
            changes.push(edit);
            continue;
        }
        if (!edit.label.trim() || !edit.title.trim()) throw Error('Each step needs a sidebar label and a heading.');
        save('inline-label-' + edit.block_key, edit.label);
        save('inline-heading-' + edit.block_key, edit.title);
        if (edit.body === edit.saved_body) continue;

        const chunks = edit.body
            .split(/\n\s*\n/)
            .map((chunk) => chunk.trim().replace(live, (_, name) => token(name)))
            .filter(Boolean);
        const names = [...edit.body.matchAll(live)].map((match) => match[1]);
        for (const name of edit.slots) {
            if (names.filter((n) => n === name).length !== 1)
                throw Error(edit.label + ' needs exactly one ' + token(name) + '.');
        }
        const unknown = names.find((n) => !edit.slots.includes(n));
        if (unknown) throw Error(edit.label + ' has an unknown placeholder ' + token(unknown) + '.');

        // Widgets, headings and numbered items are structural boundaries. Between
        // them paragraphs can be added, deleted or combined without exposing IDs.
        let run: TextPart[] = [];
        let cursor = 0;
        function flush(end: number) {
            if (end < cursor || (!run.length && end !== cursor))
                throw Error(
                    'Keep the headings, list items and live blocks in their original order in ' + edit.label + '.',
                );
            for (let i = 0; i < run.length; i++) {
                const part = run[i];
                const nextLive = run.slice(i + 1).find((p) => p.values)?.values?.[0];
                const limit = nextLive ? chunks.findIndex((chunk) => chunk.includes(token(nextLive))) : end;
                const count = fields
                    .get(part.key)!
                    .saved_body.split(/\n{2,}/)
                    .filter(Boolean).length;
                // New paragraphs before a live sentence belong to this field too.
                // Its final placeholder must still be inside it after the split.
                const requiredEnd = Math.max(
                    cursor,
                    ...(part.values ?? []).map(
                        (alias) => chunks.findIndex((chunk) => chunk.includes(token(alias))) + 1,
                    ),
                );
                const stop =
                    i === run.length - 1 || run[i + 1].values
                        ? limit
                        : Math.min(limit, Math.max(cursor + count, requiredEnd));
                let text = chunks.slice(cursor, stop).join('\n\n');
                for (const [index, alias] of (part.values ?? []).entries()) {
                    if (!text.includes(token(alias)))
                        throw Error('Keep ' + token(alias) + ' in its original section in ' + edit.label + '.');
                    text = text.replace(token(alias), token('value' + (index + 1)));
                }
                if (stop < cursor || stop > end || [...text.matchAll(live)].length !== (part.values?.length ?? 0))
                    throw Error('Keep the live values together in their original paragraphs in ' + edit.label + '.');
                save(part.key, text);
                cursor = stop;
            }
            run = [];
        }
        for (const part of edit.parts) {
            if ('slot' in part) {
                const marker = token(part.slot);
                const index = chunks.indexOf(marker, cursor);
                if (index < 0)
                    throw Error('Keep ' + marker + ' on its own line between blank lines in ' + edit.label + '.');
                flush(index);
                cursor++;
            } else if (part.prefix) {
                const prefix = part.prefix;
                const index = chunks.findIndex((chunk, i) => i >= cursor && chunk.startsWith(prefix));
                if (index < 0) throw Error('Keep the “' + prefix.trim() + '” marker in ' + edit.label + '.');
                flush(index);
                chunks[index] = chunks[index].slice(prefix.length).trim();
                run.push(part);
                flush(index + 1);
            } else {
                run.push(part);
            }
        }
        flush(chunks.length);
    }
    return changes;
}
