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
