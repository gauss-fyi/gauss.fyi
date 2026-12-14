import type { ReactNode } from 'react';

import { LessonText } from '@/components/concept/LessonText';

interface Props {
    editKey?: string;
    heading: ReactNode;
    // One short line for a gesture the control can't show, such as "Press and drag to draw".
    hint?: ReactNode;
    children: ReactNode;
}

// A control with a plain heading above it, for building a figure's inputs one
// row at a time: "Pick a subject", "How many?", "Draw a distribution".
export function Field({ heading, hint, children, editKey }: Props) {
    return (
        <section className="flex flex-col gap-2.5 not-first:mt-4 [.grid>&]:mt-0">
            <div className="flex flex-col gap-0.5">
                <h3 className="text-base font-bold text-ink">
                    {editKey ? (
                        <LessonText as="span" name={`heading-${editKey}`}>
                            {heading}
                        </LessonText>
                    ) : (
                        heading
                    )}
                </h3>
                {hint && (
                    <p className="text-sm text-ink-3">
                        {editKey ? (
                            <LessonText as="span" name={`hint-${editKey}`}>
                                {hint}
                            </LessonText>
                        ) : (
                            hint
                        )}
                    </p>
                )}
            </div>
            {children}
        </section>
    );
}
