import { expect, onTestFinished, test } from 'vite-plus/test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { review } from '../.agents/skills/writing/scripts/anagram.mjs';
import { browserStatus, lookup, pageText } from '../.agents/skills/writing/scripts/pangram.mjs';
import { HEIGHT, formatEffect, perCopyEffect } from '../resources/js/lib/examples';
import catalog from '../resources/lesson-blocks.json';

test('includes named values, inline examples and saved overrides without widgets or citation gaps', () => {
    const blocks = {
        'step-7': {
            body: 'Mean {{meanHeight}} cm, SD {{sdHeight}} cm [@study].\n\n{{heightByRegion}}',
        },
        'step-2': { body: 'We simulate {{variants}} variants. Each adds {{perCopy}}.' },
        'inline-genetics-copy-effect': { body: 'Edited effect of **{{value1}}**.' },
    };
    const props = {
        concept: { slug: 'normal-distributions-in-nature', simulations: ['genetics'] },
        content: { genetics: { blocks } },
        previewingDraft: true,
    };
    const text = pageText(props, true);
    const effect = formatEffect(perCopyEffect(HEIGHT.variants));
    expect(text).toContain('We simulate 12,000 variants. Each adds ' + effect + '.');
    expect(text).toContain('Mean ' + HEIGHT.mean + ' cm, SD ' + HEIGHT.sd + ' cm.');
    expect(text).toContain('Edited effect of ' + effect + '.');
    expect(text).toContain('standard deviation of ' + HEIGHT.environmentSd.toFixed(1) + ' cm.');
    expect(text).not.toMatch(/heightByRegion|@study|\{\{|with equal chance/);
});

test('every catalog paragraph has examples for its live fragments', () => {
    for (const [id, entries] of Object.entries(catalog)) {
        const [slug, simulation] = id.split('/');
        if (!entries.some(({ body }) => body.includes('{{'))) continue;
        const text = pageText(
            {
                concept: { slug, simulations: [simulation] },
                content: { [simulation]: { blocks: {} } },
                previewingDraft: false,
            },
            false,
        );
        expect(text, id).not.toMatch(/\[value\d+\]|\{\{/);
    }
});

test('checks only the selected page, combining CMS edits and unmodified inline prose', () => {
    const props = {
        concept: { slug: 'binomial-distribution', simulations: ['overview'], title: 'Title', summary: 'Blurb' },
        previewingDraft: true,
        content: {
            overview: {
                blocks: {
                    'step-1': { title: 'Heading', body: 'A [link](/other). {{distribution}}' },
                    'inline-binomial-definition': { body: 'Revised definition.' },
                    'inline-discrete-drag': { body: '' },
                },
            },
            other: { blocks: { 'step-1': { body: 'Other page' } } },
        },
        error: 'Private status',
    };
    const text = pageText(props, true);
    expect(text).toContain('Blurb');
    expect(text).toContain('A link.');
    expect(text).toContain('Revised definition.');
    expect(text).toContain('probability of success');
    expect(text).not.toMatch(/Drag either|Other page|Private status|\/other|\{\{|binomial distribution describes/i);
    expect(() => pageText(props, false)).toThrow(/version/);
    expect(() => pageText({ previewingDraft: false }, false)).toThrow(/No lesson/);
});

test('checks About page prose without unrelated application data', () => {
    const page = { blocks: [{ title: 'About', body: 'Our **text**.' }] };
    expect(pageText({ page, previewingDraft: false, topics: ['Other'] }, false)).toBe('About\n\nOur text.');
});

function cache() {
    const dir = mkdtempSync(join(tmpdir(), 'pangram-test-'));
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
    return dir;
}

function about(body = 'Saved copy') {
    return { path: '/about', props: { previewingDraft: false, page: { blocks: [{ body }] } } };
}

test.each([0, 98, 99, 99.001, 99.8, 100])('stores the manual percentage %s once for this copy', (percent) => {
    const dir = cache();
    const { sha256: expected, text } = browserStatus(about(), dir);
    expect(text).toBe('Saved copy');
    expect(lookup(text, dir)).toBeNull();
    expect(browserStatus({ ...about('Edited'), expected, percent }, dir)).toEqual({ state: 'changed' });
    const result = browserStatus({ ...about(), expected, percent }, dir);
    expect(result).toEqual({
        state: 'scored',
        sha256: expected,
        text,
        percent,
        passed: percent > 99,
        checkedAt: expect.any(String),
    });
    expect(lookup(text, dir)).toMatchObject({ source: 'manual', humanPercent: percent, passed: percent > 99 });
    expect(browserStatus(about('Edited'), dir)).toMatchObject({ state: 'unchecked' });
    expect(browserStatus(about(), dir)).toEqual(result);
    expect(browserStatus({ ...about(), expected, percent: 55 }, dir)).toEqual(result);
    const draft = about();
    draft.path += '?draft=1';
    draft.props.previewingDraft = true;
    expect(browserStatus(draft, dir)).toEqual(result);
});

test.each([null, undefined, '100', -1, 100.01, NaN])('invalid score %s leaves the lesson unchecked', (percent) => {
    const dir = cache();
    const { sha256: expected, text } = browserStatus(about(), dir);
    expect(() => browserStatus({ ...about(), expected, percent }, dir)).toThrow('Invalid Pangram score');
    expect(lookup(text, dir)).toBeNull();
});

test('existing Pangram scores still appear on matching lessons', () => {
    const dir = cache();
    const { sha256 } = browserStatus(about(), dir);
    writeFileSync(
        join(dir, sha256 + '.json'),
        JSON.stringify({ sha256, scores: { stage: 'STAGE_SUCCESS', fraction_human: 1 } }),
    );
    expect(browserStatus(about(), dir)).toMatchObject({ state: 'scored', percent: 100, passed: true });
});

test('Anagram checks the saved copy offline and reuses only results for identical text', () => {
    const dir = cache();
    const local = cache();
    const input = about('A 🐈 sits here.');
    const { sha256: expected } = browserStatus(input, dir);
    const run = (text) => {
        expect(text).toBe('A 🐈 sits here.');
        return {
            verdict: 'Mixed',
            ai_share: 0.42,
            coverage: { retained_fraction: 0.92 },
            passages: [
                {
                    segments: [
                        { label: 'H', source_ranges: [[0, 3]] },
                        { label: 'AA', source_ranges: [[4, 8]] },
                        { label: 'AG', source_ranges: [[9, 13]] },
                    ],
                },
            ],
        };
    };
    const result = review({ ...input, expected }, local, run);
    expect(result.ranges).toEqual([
        { start: 5, end: 9, label: 'AA' },
        { start: 10, end: 14, label: 'AG' },
    ]);
    expect(result.coverage).toBe(0.92);
    const unexpected = () => {
        throw new Error('Should not run');
    };
    expect(review({ ...input, expected }, local, unexpected)).toEqual(result);
    expect(review({ ...about('Changed'), expected }, local, unexpected)).toEqual({ state: 'changed' });
    expect(browserStatus(input, dir).state).toBe('unchecked');
});
