import { Children, Fragment, isValidElement, type ReactNode } from 'react';

// The full editor and the popup must assign the same slot numbers, even for conditional content.
export function lessonTemplate(children: ReactNode, Tex: unknown) {
    const slots: Record<string, ReactNode> = {};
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
    return { source, slots };
}
