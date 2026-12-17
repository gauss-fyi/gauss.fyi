import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vite-plus/test';

import { Editing } from '../resources/js/components/concept/EditText';
import { LessonText } from '../resources/js/components/concept/LessonText';
import { Prose } from '../resources/js/components/concept/Prose';

test('the public sees the live calculation in edited lesson prose without editor controls', () => {
    const page = {
        title: null,
        summary: null,
        has_draft: false,
        blocks: {
            'inline-example': {
                label: 'Example',
                title: 'Example',
                body: 'The mean is {{value1}}. Again, {{value1}}.',
            },
        },
    };
    for (const mean of [4, 8]) {
        const html = renderToStaticMarkup(
            <Editing.Provider value={{ page }}>
                <LessonText name="example">
                    Sample mean <>{mean.toFixed(2)}</>
                </LessonText>
            </Editing.Provider>,
        );
        expect(html).toBe(`<p>The mean is ${mean.toFixed(2)}. Again, ${mean.toFixed(2)}.</p>`);
    }
});

test('editors can select individual paragraphs and bullets while live blocks stay intact', () => {
    const text = 'First.\n\nSecond.\n\n- One\n- Two\n\n{{chart}}';
    const html = renderToStaticMarkup(
        <Editing.Provider value={{ open: () => {} }}>
            <Prose blockKey="step-1" text={text} slots={{ chart: <canvas /> }} />
        </Editing.Provider>,
    );
    expect(html.match(/title="Edit text"/g)).toHaveLength(4);
    expect(html).toContain('<canvas>');
});
