import { useContext, type ReactNode } from 'react';
import { Tex } from '@/components/math/Tex';
import { Editing, EditText } from './EditText';
import { lessonTemplate } from '@/lib/lessonTemplate';
import { InlineProse, Prose } from './Prose';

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
    // An empty override removes a paragraph merged into its neighbor in the full editor.
    if (Tag === 'p' && stored === '') return null;
    if (!open && !stored) return <Tag className={className}>{children}</Tag>;

    const { source, slots } = lessonTemplate(children, Tex);
    if (Tag === 'p' && stored && (/\n\s*\n/.test(stored) || /^(?:[-*] |\$\$)/.test(stored))) {
        return <Prose blockKey={key} text={stored} slots={slots} className={className} />;
    }
    return (
        <Tag className={className}>
            {stored ? <InlineProse text={stored} slots={slots} /> : children}
            <EditText field="body" blockKey={key} text={stored || source} previous={stored || null} slots={slots} />
        </Tag>
    );
}
