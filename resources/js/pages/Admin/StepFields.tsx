import { useRef, type Ref, type CSSProperties } from 'react';
import { InlineProse } from '@/components/concept/Prose';
import { StepPreview } from './StepPreview';
import type { EditableBlock } from './editorSteps';

const estimateRows = (text: string, charsPerLine = 54) =>
    Math.max(
        8,
        text.split('\n').reduce((total, line) => total + Math.max(1, Math.ceil(line.length / charsPerLine)), 0) + 2,
    );

interface Props {
    path: string;
    block: EditableBlock;
    viewMode: 'write' | 'split' | 'preview';
    textareaRef?: Ref<HTMLTextAreaElement>;
    onChange: (patch: Partial<EditableBlock>) => void;
    compact?: boolean;
}
export function StepFields({ path, block, viewMode, textareaRef, onChange, compact = false }: Props) {
    const previewRef = useRef<HTMLDivElement>(null);
    const longStep = viewMode === 'split' && (compact || block.saved_body.length > 1200);
    return (
        <>
            <div className="grid gap-3 sm:grid-cols-[14rem_minmax(0,1fr)]">
                <label className="flex flex-col gap-1 text-xs font-medium text-ink-2">
                    Sidebar label
                    <input
                        type="text"
                        value={block.label}
                        onChange={(e) => onChange({ label: e.target.value })}
                        className="rounded-xl border border-rule bg-paper-2 px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                    />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-ink-2">
                    Step heading
                    <input
                        type="text"
                        data-markdown
                        value={block.title}
                        onChange={(e) => onChange({ title: e.target.value })}
                        className="rounded-xl border border-rule bg-paper-2 px-3 py-2 text-sm font-medium text-ink outline-none focus:border-ink"
                    />
                </label>
            </div>
            {block.slots.length > 0 && viewMode !== 'preview' && (
                <p className="text-xs text-ink-3">Leave a blank line above and below each standalone placeholder.</p>
            )}
            <div className={viewMode === 'split' ? 'grid min-w-0 gap-4 lg:grid-cols-2' : 'flex flex-col gap-4'}>
                {viewMode !== 'preview' && (
                    <label className="flex h-full flex-col gap-1 text-xs font-medium text-ink-2">
                        Markdown body
                        <textarea
                            data-markdown
                            ref={textareaRef}
                            onScroll={
                                longStep
                                    ? (event) => {
                                          const input = event.currentTarget;
                                          const preview = previewRef.current;
                                          if (!preview) return;
                                          const fraction =
                                              input.scrollTop / Math.max(1, input.scrollHeight - input.clientHeight);
                                          preview.scrollTop = fraction * (preview.scrollHeight - preview.clientHeight);
                                      }
                                    : undefined
                            }
                            rows={estimateRows(block.body, viewMode === 'split' ? 54 : 96)}
                            style={{ fieldSizing: 'content' } as CSSProperties}
                            value={block.body}
                            onChange={(e) => onChange({ body: e.target.value })}
                            className={`min-h-48 w-full flex-1 resize-y rounded-xl border border-rule bg-paper-2 px-3.5 py-2.5 font-mono text-[13px] leading-relaxed text-ink outline-none focus:border-ink ${longStep ? 'h-[var(--editor-height,60dvh)] max-h-[var(--editor-height,60dvh)] flex-none' : ''}`}
                        />
                    </label>
                )}

                {viewMode !== 'write' && (
                    <div
                        ref={previewRef}
                        className={`flex min-w-0 flex-col gap-2 rounded-2xl border border-rule bg-paper-2/40 p-4 ${longStep ? 'max-h-[calc(var(--editor-height,60dvh)+1.25rem)] overflow-y-auto' : ''}`}
                    >
                        <span className="font-mono text-[11px] tracking-wider text-ink-3 uppercase">
                            Rendered preview
                        </span>
                        <h3 className="text-xl font-bold tracking-tight text-ink">
                            <InlineProse text={block.title} previewSlots />
                        </h3>
                        <div className="flex shrink-0 flex-col gap-3 text-[15px] leading-relaxed text-ink-2">
                            <StepPreview path={path} block={block} />
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
