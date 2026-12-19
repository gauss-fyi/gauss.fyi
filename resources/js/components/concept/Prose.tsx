import { Link } from '@inertiajs/react';
import { Fragment, type ReactNode } from 'react';

import { useUnits } from '@/hooks/useUnits';
import { unitText, unitSlot } from '@/lib/units';
import { Cite } from '@/components/cite/Cite';
import { Tex } from '@/components/math/Tex';
import { REFERENCES, type ReferenceId } from '@/lib/references';

import { EditText } from './EditText';
import { lessonEquation } from './lessonEquations';

export type ProseSlots = Record<string, ReactNode>;

interface InlineProps {
    text: string;
    slots?: ProseSlots;
    // When true (used in the editor preview), unresolved {{slot}} tokens render as styled badges.
    previewSlots?: boolean;
}

interface ProseProps extends InlineProps {
    blockKey?: string;
    wide?: boolean;
    className?: string;
}

const isReferenceId = (key: string): key is ReferenceId => Object.prototype.hasOwnProperty.call(REFERENCES, key);

// Matches inline tokens in priority order:
// 1. {{slot}}   2. [@cite]   3. $math$   4. [text](href)
// 5. **bold with optional *italics* inside**   6. *italic*  7. `code`
const INLINE_TOKEN =
    /\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}|\[@([A-Za-z0-9_.-]+)\]|\$([^$\n]+?)\$|\[([^\]]+)\]\(([^)\s]+)\)|\*\*((?:[^*]|\*[^*\n]+\*)+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`/g;

// Extracts valid citation IDs referenced via `[@id]` in a Markdown string, preserving first-seen order.
export function extractReferenceIds(text: string): ReferenceId[] {
    const seen = new Set<ReferenceId>();
    const ids: ReferenceId[] = [];
    const pattern = /\[@([A-Za-z0-9_.-]+)\]/g;

    for (const match of text.matchAll(pattern)) {
        const key = match[1];
        if (isReferenceId(key) && !seen.has(key)) {
            seen.add(key);
            ids.push(key);
        }
    }

    return ids;
}

// Renders a single inline Markdown string with KaTeX math, citations, links, emphasis, and live {{slots}}.
export function InlineProse({ text, slots, previewSlots = false }: InlineProps) {
    const units = useUnits();
    const renderText = (part: string) => (previewSlots ? part : unitText(part, units));
    const nodes: ReactNode[] = [];
    let cursor = 0;
    let key = 0;

    for (const match of text.matchAll(INLINE_TOKEN)) {
        const index = match.index ?? 0;
        if (index > cursor) {
            nodes.push(renderText(text.slice(cursor, index)));
        }

        const [full, slotName, citeId, math, linkText, linkHref, bold, italic, code] = match;

        if (slotName !== undefined) {
            if (slots && Object.prototype.hasOwnProperty.call(slots, slotName)) {
                const value = slots[slotName];
                const suffix = text.slice(index + full.length);
                nodes.push(
                    <Fragment key={key++}>
                        {!previewSlots && (typeof value === 'number' || typeof value === 'string')
                            ? unitSlot(value, suffix, units)
                            : value}
                    </Fragment>,
                );
            } else if (previewSlots) {
                nodes.push(
                    <span
                        key={key++}
                        className="mx-0.5 inline-block rounded-md border border-dashed border-series-1/60 bg-series-1/10 px-1.5 py-0.5 font-mono text-[0.82em] text-series-1"
                    >
                        {`{{${slotName}}}`}
                    </span>,
                );
            } else {
                nodes.push(full);
            }
        } else if (citeId !== undefined) {
            if (isReferenceId(citeId)) {
                nodes.push(<Cite key={key++} id={citeId} />);
            } else {
                nodes.push(
                    <span key={key++} className="rounded bg-series-3/15 px-1 font-mono text-xs text-series-3">
                        {`[@${citeId}]`}
                    </span>,
                );
            }
        } else if (math !== undefined) {
            nodes.push(<Tex key={key++}>{math}</Tex>);
        } else if (linkText !== undefined && linkHref !== undefined) {
            if (linkHref.startsWith('/')) {
                nodes.push(
                    <Link
                        key={key++}
                        href={linkHref}
                        className="underline decoration-rule underline-offset-4 hover:decoration-ink"
                    >
                        <InlineProse text={linkText} slots={slots} previewSlots={previewSlots} />
                    </Link>,
                );
            } else if (/^https?:\/\//i.test(linkHref)) {
                nodes.push(
                    <a
                        key={key++}
                        href={linkHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-rule underline-offset-4 hover:decoration-ink"
                    >
                        <InlineProse text={linkText} slots={slots} previewSlots={previewSlots} />
                    </a>,
                );
            } else if (linkHref.startsWith('mailto:')) {
                nodes.push(
                    <a
                        key={key++}
                        href={linkHref}
                        className="underline decoration-rule underline-offset-4 hover:decoration-ink"
                    >
                        <InlineProse text={linkText} slots={slots} previewSlots={previewSlots} />
                    </a>,
                );
            } else {
                nodes.push(full);
            }
        } else if (bold !== undefined) {
            nodes.push(
                <strong key={key++} className="font-semibold text-ink">
                    <InlineProse text={bold} slots={slots} previewSlots={previewSlots} />
                </strong>,
            );
        } else if (italic !== undefined) {
            nodes.push(
                <em key={key++}>
                    <InlineProse text={italic} slots={slots} previewSlots={previewSlots} />
                </em>,
            );
        } else if (code !== undefined) {
            nodes.push(
                <code key={key++} className="rounded bg-paper-2 px-1 py-0.5 font-mono text-[0.88em] text-ink">
                    {code}
                </code>,
            );
        }

        cursor = index + full.length;
    }

    if (cursor < text.length) {
        nodes.push(renderText(text.slice(cursor)));
    }

    return <>{nodes}</>;
}

const STANDALONE_SLOT = /^\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}$/;
const DISPLAY_MATH = /^\$\$([\s\S]+?)\$\$$/;

// Group the rendered paragraphs so inline edits still target offsets in the full step.
function withDetails(blocks: string[], rendered: ReactNode[]) {
    const result: ReactNode[] = [];
    for (let i = 0; i < blocks.length; i++) {
        const summary = blocks[i].match(/^:::details +(.+)$/);
        const end = summary ? blocks.indexOf(':::', i + 1) : -1;
        if (!summary || end < 0) {
            result.push(rendered[i]);
            continue;
        }
        result.push(
            <details key={i} className="min-w-0 rounded-2xl border border-dashed border-ink-3">
                <summary className="cursor-pointer px-4 py-3 font-semibold text-ink">{summary[1]}</summary>
                <div className="flex min-w-0 flex-col gap-3 px-3 pb-4 sm:px-4">{rendered.slice(i + 1, end)}</div>
            </details>,
        );
        i = end;
    }
    return result;
}

// Renders multi-paragraph Markdown stored in the CMS database, hydrating live {{slots}},
// inline/display KaTeX math, and [@citation] references. A paragraph whose every line
// starts with "- " is a bulleted list.
export function Prose({ text, slots, previewSlots = false, className, blockKey, wide }: ProseProps) {
    const source = text.replace(/\r\n/g, '\n');
    const blocks = source
        .split(/\n{2,}/)
        .map((chunk) => chunk.trim())
        .filter((chunk) => chunk.length > 0);

    let cursor = 0;
    const rendered = blocks.map((block, index) => {
        const start = source.indexOf(block, cursor);
        cursor = start + block.length;
        const edit = blockKey && (
            <EditText blockKey={blockKey} field="body" text={block} previous={source} start={start} slots={slots} />
        );
        const displayMatch = block.match(DISPLAY_MATH);
        if (displayMatch) {
            return (
                <Fragment key={index}>
                    <Tex display className="overflow-x-auto text-base text-ink min-[360px]:text-[17px]">
                        {displayMatch[1].trim()}
                    </Tex>
                    {edit}
                </Fragment>
            );
        }

        const slotMatch = block.match(STANDALONE_SLOT);
        if (slotMatch) {
            const slotName = slotMatch[1];
            if (slots && Object.prototype.hasOwnProperty.call(slots, slotName)) {
                const value = slots[slotName];
                return value ? <Fragment key={index}>{value}</Fragment> : null;
            }
            const equation = lessonEquation(slotName);
            if (equation) return <Fragment key={index}>{equation}</Fragment>;
            if (previewSlots) {
                return (
                    <div
                        key={index}
                        className="rounded-xl border border-dashed border-series-1/50 bg-series-1/5 px-3 py-2 font-mono text-xs text-series-1"
                    >
                        Live block slot: {`{{${slotName}}}`}
                    </div>
                );
            }
            return null;
        }

        if (block.startsWith('> ')) {
            return (
                <p
                    key={index}
                    role="note"
                    className="max-w-2xl rounded-r-xl border-l-4 border-series-1 bg-series-1/5 px-4 py-3"
                >
                    <InlineProse text={block.slice(2)} slots={slots} previewSlots={previewSlots} />
                    {edit}
                </p>
            );
        }

        const heading = block.match(/^(#{3,4}) (.+)$/);
        if (heading) {
            const Tag = heading[1] === '###' ? 'h3' : 'h4';
            return (
                <Tag
                    key={index}
                    className={'mt-3 leading-snug font-semibold text-ink' + (Tag === 'h3' ? ' text-lg' : '')}
                >
                    <InlineProse text={heading[2]} slots={slots} previewSlots={previewSlots} />
                    {edit}
                </Tag>
            );
        }

        const lines = block.split('\n');
        if (lines.every((line) => /^\d+\. /.test(line))) {
            return (
                <ol key={index} start={parseInt(lines[0], 10)} className="max-w-2xl list-decimal space-y-2 pl-6">
                    {lines.map((line, i) => (
                        <li key={i}>
                            <InlineProse text={line.replace(/^\d+\. /, '')} slots={slots} previewSlots={previewSlots} />
                        </li>
                    ))}
                </ol>
            );
        }
        if (lines.every((line) => /^[-*] /.test(line))) {
            let offset = start;
            return (
                <ul key={index} className="flex list-disc flex-col gap-2 pl-5">
                    {lines.map((line, item) => {
                        const itemStart = offset + 2;
                        offset += line.length + 1;
                        return (
                            <li key={item}>
                                <InlineProse text={line.slice(2)} slots={slots} previewSlots={previewSlots} />
                                {blockKey && (
                                    <EditText
                                        blockKey={blockKey}
                                        field="body"
                                        text={line.slice(2)}
                                        previous={source}
                                        start={itemStart}
                                        slots={slots}
                                    />
                                )}
                            </li>
                        );
                    })}
                </ul>
            );
        }

        return (
            <p key={index} className={wide ? 'max-w-2xl' : undefined}>
                <InlineProse text={block} slots={slots} previewSlots={previewSlots} />
                {edit}
            </p>
        );
    });

    const content = source.includes(':::details ') ? withDetails(blocks, rendered) : rendered;
    return className ? <div className={className}>{content}</div> : <>{content}</>;
}
