import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vite-plus/test';

import { type ContentBlockRecord, toEditableBlocks, isUnsaved } from '../resources/js/pages/Admin/editorSteps';
import { StepFields } from '../resources/js/pages/Admin/StepFields';

const path = 'degrees-of-freedom/free-values';
const record: ContentBlockRecord = {
    id: 1,
    concept_page_id: 1,
    position: 0,
    block_key: 'step-1',
    label: 'The concept',
    title: 'A missing number',
    body: 'Suppose we have three numbers.\n\n{{missingNumber}}\n\n{{solveForThird}}',
    slots: ['missingNumber', 'solveForThird'],
    has_draft: false,
    draft_label: null,
    draft_title: null,
    draft_body: null,
    updated_at: '',
};

test('the pencil and the page editor show the whole stored document with the same equations', () => {
    const [block] = toEditableBlocks([record]);
    for (const compact of [true, false]) {
        const html = renderToStaticMarkup(
            <StepFields path={path} block={block} compact={compact} viewMode="split" onChange={() => {}} />,
        );
        expect(html).toContain(record.body);
        expect(html).toContain(record.label);
        expect(html).toContain(record.title);
        expect(html.match(/katex-display/g)).toHaveLength(2);
        expect(html).not.toContain('katex-error');
    }
});

test('draft prose can change order, paragraph count and headings independently of published prose', () => {
    const body = '### Another approach\n\n{{solveForThird}}\n\nNew text.\n\nMore text.\n\n{{missingNumber}}';
    const [block] = toEditableBlocks([{ ...record, has_draft: true, draft_body: body }]);
    expect(block.body).toBe(body);
    expect(block.published_body).toBe(record.body);
    expect(isUnsaved(block)).toBe(false);
    expect(isUnsaved({ ...block, body: body + '\n\nAnother paragraph.' })).toBe(true);
});

test('the estimation step shows the regression equation and table in context', () => {
    const [block] = toEditableBlocks([
        {
            ...record,
            block_key: 'step-2',
            body: 'For example,\n\n{{regressionEquation}}\n\nTo draw a line\n\n{{degreesOfFreedomTable}}',
            slots: ['regressionEquation', 'degreesOfFreedomTable'],
        },
    ]);
    const html = renderToStaticMarkup(<StepFields path={path} block={block} viewMode="preview" onChange={() => {}} />);
    expect(html).toMatch(/For example,[\s\S]+katex-display[\s\S]+beta_1[\s\S]+To draw[\s\S]+<table/);
});

test('the editor keeps optional calculations and live controls inside a collapsed section', () => {
    const body = 'Intro\n\n:::details A little refresher on z-scores\n\n$$z=1$$\n\n{{distance}}\n\n:::\n\nNext step';
    const [block] = toEditableBlocks([{ ...record, body, slots: ['distance'] }]);
    const html = renderToStaticMarkup(
        <StepFields path="normal-curve/formula" block={block} viewMode="preview" onChange={() => {}} />,
    );
    expect(html).toMatch(
        /Intro[\s\S]*<details class="[^"]*"><summary[^>]*>A little refresher on z-scores<\/summary>[\s\S]*katex-display[\s\S]*\{\{distance\}\}[\s\S]*<\/details>[\s\S]*Next step/,
    );
    expect(html).not.toContain(':::');
});

test('the variance proof uses d for sample deviations throughout the rendered equations', () => {
    const slots = [
        'residualAndError',
        'squareBothSides',
        'sumTerms',
        'firstTerm',
        'secondTerm',
        'sumOfResiduals',
        'combineTerms',
    ];
    const body = slots.map((slot) => '{{' + slot + '}}').join('\n\n');
    const [block] = toEditableBlocks([{ ...record, block_key: 'variance-bias', body, slots }]);
    const html = renderToStaticMarkup(<StepFields path={path} block={block} viewMode="preview" onChange={() => {}} />);
    expect(html.match(/katex-display/g)).toHaveLength(slots.length);
    expect(html).toContain('d_i');
    expect(html).toContain('d_n');
    expect(html).not.toMatch(/r_[i12n]|katex-error/);
});
