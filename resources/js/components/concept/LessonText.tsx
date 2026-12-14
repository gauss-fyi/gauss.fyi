import { Children, Fragment, isValidElement, useContext, type ReactNode } from 'react';
import { Tex } from '@/components/math/Tex';
import { Editing, EditText } from './EditText';
import { InlineProse, type ProseSlots } from './Prose';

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

    const slots: ProseSlots = {};
    let source = '';
    let index = 0;
    // Field headings may group the whole sentence in a fragment.
    const parts =
        isValidElement<{ children: ReactNode }>(children) && children.type === Fragment
            ? children.props.children
            : children;
    Children.forEach(parts, (child) => {
        if (typeof child === 'string') {
            source += child;
        } else if (
            isValidElement<{ children?: ReactNode }>(child) &&
            child.type === 'strong' &&
            typeof child.props.children === 'string'
        ) {
            source += '**' + child.props.children + '**';
        } else if (
            isValidElement<{ children?: ReactNode }>(child) &&
            child.type === Tex &&
            typeof child.props.children === 'string'
        ) {
            source += '$' + child.props.children + '$';
        } else {
            const slot = 'value' + ++index;
            slots[slot] = child;
            source += '{{' + slot + '}}';
        }
    });
    return (
        <Tag className={className}>
            {stored ? <InlineProse text={stored} slots={slots} /> : children}
            <EditText field="body" blockKey={key} text={stored || source} previous={stored || null} slots={slots} />
        </Tag>
    );
}
