import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vite-plus/test';

import { Editing } from '../resources/js/components/concept/EditText';
import { LessonText } from '../resources/js/components/concept/LessonText';
import { Prose } from '../resources/js/components/concept/Prose';

test('italics inside bold render in both the editor preview and the lesson', () => {
    const text =
        'We **observe test statistics that are *too large* more often than test statistics that are too small.**';
    for (const previewSlots of [true, false]) {
        const html = renderToStaticMarkup(<Prose text={text} previewSlots={previewSlots} />);
        expect(html).toMatch(
            /We <strong[^>]*>observe test statistics that are <em>too large<\/em> more often than test statistics that are too small\.<\/strong>/,
        );
    }
});

test('italics can end with the bold span without swallowing the next one', () => {
    const html = renderToStaticMarkup(
        <Prose text="**The *mean* is *{{value}}*** and **rising**." slots={{ value: '3' }} />,
    );
    expect(html).toMatch(
        /<strong[^>]*>The <em>mean<\/em> is <em>3<\/em><\/strong> and <strong[^>]*>rising<\/strong>\./,
    );
});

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

test('a takeaway keeps inline formatting and its editable Markdown source', () => {
    const text = '> Compare **both** cutoffs.';
    const html = renderToStaticMarkup(
        <Editing.Provider value={{ open: () => {} }}>
            <Prose blockKey="step-2" text={text} />
        </Editing.Provider>,
    );
    expect(html).toMatch(/role="note"[^>]*>Compare <strong[^>]*>both<\/strong> cutoffs\./);
    expect(html).toContain('Edit text — &gt; Compare **both** cutoffs.');
});
