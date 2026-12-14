import { useContext, type ReactNode } from 'react';
import { Tex } from '@/components/math/Tex';
import { Editing, EditText } from './EditText';
import { lessonTemplate } from '@/lib/lessonTemplate';
import { InlineProse } from './Prose';

interface Props {
    name: string;
    as?: 'p' | 'h3' | 'h4' | 'li' | 'span';
    className?: string;
    children: ReactNode;
}

// A stable name identifies each paragraph, even when other paragraphs are inserted.
// Keep live expressions (including formatted strings) in fragments so they're slots.
export function LessonText({ name, as: Tag = 'p', className, children }: Props) {
    const { page, open } = useContext(Editing);
    const key = 'inline-' + name;
    const stored = page?.blocks[key]?.body;
    if (!open && !stored) return <Tag className={className}>{children}</Tag>;

    const { source, slots } = lessonTemplate(children, Tex);
    return (
        <Tag className={className}>
            {stored ? <InlineProse text={stored} slots={slots} /> : children}
            <EditText field="body" blockKey={key} text={stored || source} previous={stored || null} slots={slots} />
        </Tag>
    );
}
