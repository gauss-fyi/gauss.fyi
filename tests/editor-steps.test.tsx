import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vite-plus/test';

import catalog from '../resources/lesson-blocks.json';
import { assembleSteps, changedFields, type EditableBlock } from '../resources/js/pages/Admin/editorSteps';
import { StepPreview } from '../resources/js/pages/Admin/StepPreview';

const freedom = 'degrees-of-freedom/free-values';
function records(path: keyof typeof catalog): EditableBlock[] {
    return catalog[path].map(({ key, kind, body }, position) => ({
        block_key: key,
        position,
        slots: [...body.matchAll(/{{(value\d+)}}/g)].map((m) => m[1]),
        label: kind,
        title: kind,
        body,
        saved_label: kind,
        saved_title: kind,
        saved_body: body,
        published_label: kind,
        published_title: kind,
        published_body: body,
    }));
}

for (const [path, count] of [
    ['standard-deviation/spread', 5],
    ['covariance/paired-data', 7],
    [freedom, 5],
] as const) {
    test(path + ' round trips every step and preserves the popup keys', () => {
        const source = records(path);
        const fields = assembleSteps(path, source);
        const steps = fields.filter((field) => field.parts);
        expect(steps).toHaveLength(count);
        expect(
            steps.flatMap((step) => step.parts!.filter((p) => 'key' in p)).length + 2 * count + fields.length - count,
        ).toBe(source.length);
        for (const step of steps) {
            expect(step.body).not.toContain('{{value');
            expect(changedFields([{ ...step, body: step.body + '\n' }], source)).toEqual([]);
            expect(renderToStaticMarkup(<StepPreview block={step} />)).not.toContain('katex-error');
        }
    });
}

test('the estimation step shows the regression equation and table in context', () => {
    const source = records(freedom);
    const step = assembleSteps(freedom, source)[4];
    expect(step.label).toBe('Estimation & DF');
    expect(step.body).toContain('such as below:\n\n{{regressionEquation}}\n\nTo draw');
    const html = renderToStaticMarkup(<StepPreview block={step} />);
    expect(html).toMatch(/such as below:[\s\S]+katex-display[\s\S]+beta_1[\s\S]+To draw[\s\S]+<table/);
    expect(changedFields([{ ...step, body: step.body.replace('Now, consider', 'Consider') }], source)).toMatchObject([
        { block_key: 'inline-freedom-now-consider-if-we-use' },
    ]);
    expect(() => changedFields([{ ...step, body: step.body.replace('{{regressionEquation}}', '') }], source)).toThrow(
        'regressionEquation',
    );
});

test('a saved popup edit and a draft can be combined, split and reopened', () => {
    const source = records(freedom);
    const first = source.find((f) => f.block_key === 'inline-freedom-estimating-the-mean-leaves-degrees')!;
    first.body = first.saved_body = 'Draft.';
    first.published_body = 'Popup.';
    const step = assembleSteps(freedom, source)[4];
    expect(step.published_body).toMatch(/^Popup\./);
    expect(step.body).toMatch(/^Draft\./);
    for (const text of ['Combined.', 'One.\n\nTwo.\n\nThree.']) {
        const body = text + step.body.slice(step.body.indexOf('\n\n{{regressionEquation}}'));
        const changed = changedFields([{ ...step, body }], source);
        const after = source.map((r) => changed.find((f) => f.block_key === r.block_key) ?? r);
        expect(assembleSteps(freedom, after)[4].body).toBe(body);
    }
});

test('named values are translated only inside their own paragraphs', () => {
    const source = records(freedom);
    const step = assembleSteps(freedom, source)[3];
    const body = step.body.replace('Suppose the population mean is', 'Let the population mean be');
    expect(changedFields([{ ...step, body }], source)).toMatchObject([
        { body: expect.stringContaining('mean be {{value1}}') },
    ]);
    expect(() => changedFields([{ ...step, body: body.replace('{{populationMean}}', '5') }], source)).toThrow(
        'populationMean',
    );
});

test('inserting a paragraph before a live sentence keeps its original values', () => {
    const source = records(freedom);
    const step = assembleSteps(freedom, source)[2];
    const body = step.body.replace('The sample mean is', 'One more paragraph.\n\nThe sample mean is');
    const edits = changedFields([{ ...step, body }], source);
    expect(edits).toMatchObject([
        {
            block_key: 'inline-freedom-the-sample-mean-is',
            body: 'One more paragraph.\n\nThe sample mean is {{value1}} {{value2}}.',
        },
    ]);
});
