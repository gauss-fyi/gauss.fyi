import { expect, test } from 'vite-plus/test';
import { differences, highlightedWords } from '../resources/js/lib/productionCopy';
import type { ResolvedBlock } from '../resources/js/types/concept';

const lesson = (blocks: Record<string, ResolvedBlock>) => ({
    title: 'Intervals',
    summary: 'Coverage',
    page: { title: null, summary: null, has_draft: false, blocks },
});
const step = (title: string, body: string) => ({ title, label: title, body });

test('the production edit stays paired with its paragraph when the local lesson gains a step', () => {
    const first =
        'This range tells us where we’d expect the middle 95% of sample means to fall if we knew the population';
    const last = step('Constructing intervals', 'Same method');
    const local = lesson({
        'step-1': step('Sampling', 'Intro\n\n' + first + '. A confidence interval goes the other way.\n\nMore.'),
        'step-2': step('Properties', '{{simulation}}'),
        'step-3': last,
    });
    const live = lesson({ 'step-1': step('Sampling', 'Intro\n\n' + first + ' mean. \n\nMore.'), 'step-2': last });
    expect(differences(local, live)).toEqual([
        {
            heading: 'Sampling',
            production: first + ' mean.',
            local: first + '. A confidence interval goes the other way.',
        },
        { heading: 'Properties', production: '', local: 'Properties\n\n{{simulation}}' },
    ]);
});
test('includes live-only inline edits, metadata and site pages', () => {
    const local = lesson({});
    const live = lesson({ 'inline-note': step('Note', 'Live only') });
    live.summary = 'Live summary';
    expect(differences(local, live)).toEqual([
        { heading: 'Series summary', production: 'Live summary', local: 'Coverage' },
        { heading: 'Note', production: 'Live only', local: '' },
    ]);
    const site = (body: string) => ({ blocks: [{ key: 'intro', title: 'About', body }] });
    expect(differences(site('Draft'), site('Published'))).toEqual([
        { heading: 'About', production: 'Published', local: 'Draft' },
    ]);
});
test('ignores storage order, draft flags and trailing whitespace, and keeps Markdown and slots', () => {
    const a = step('A', '**{{value}}**');
    const b = step('B', 'Copied');
    const local = lesson({ 'step-1': a, 'step-2': b });
    const live = lesson({ 'step-2': b, 'step-1': { ...a, body: a.body + '  ' } });
    live.page.has_draft = true;
    expect(differences(local, live)).toEqual([]);
    live.page.blocks['step-1'].body = '{{other}}';
    expect(differences(local, live)).toEqual([{ heading: 'A', local: a.body, production: '{{other}}' }]);
});

test('a repeated phrase in the local addition does not hide the deleted word in the first sentence', () => {
    const prefix = 'If we knew the population';
    const live = prefix + ' mean.';
    const local = prefix + '. We estimate the population mean.';
    const words = highlightedWords(live, local)!;
    expect(
        words
            .filter((w) => w.removed)
            .map((w) => w.value)
            .join('')
            .trim(),
    ).toBe('mean');
    expect(
        words
            .filter((w) => !w.removed)
            .map((w) => w.value)
            .join(''),
    ).toBe(local);
    expect(
        words
            .filter((w) => !w.added)
            .map((w) => w.value)
            .join(''),
    ).toBe(live);
});
