import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const directory = join(homedir(), '.local', 'share', 'gauss.fyi', 'pangram');
const catalog = JSON.parse(readFileSync(new URL('../../../../resources/lesson-blocks.json', import.meta.url), 'utf8'));
// Use one reproducible example per lesson. Drawing another sample must not invalidate a saved check.
const examples = JSON.parse(readFileSync(new URL('./pangram-examples.json', import.meta.url), 'utf8'));

// A few walkthroughs inserted steps without renumbering the existing CMS keys.
const stepOrder = {
    'degrees-of-freedom/free-values': ['step-1', 'sample-mean', 'step-3', 'variance-bias', 'step-2'],
    'sampling-distribution/sample-means': [
        'step-1',
        'step-2',
        'step-many-samples',
        'step-3',
        'step-normal-approximation',
        'step-standard-error',
        'step-quantifying-uncertainty',
    ],
};

function fillSlots(text, values) {
    return text?.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (token, name) => {
        // LessonText numbers its fragments value1, value2, ... while CMS steps use named slots.
        if (Array.isArray(values))
            return /^value\d+$/.test(name) ? (values[Number(name.slice(5)) - 1] ?? token) : token;
        if (values && Object.hasOwn(values, name)) return values[name];
        return token;
    });
}

function prose(parts) {
    return (
        parts
            .filter(Boolean)
            .join('\n\n')
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
            .replace(/[ \t]*\[@[^\]]+\]|\$\$[\s\S]*?\$\$/g, '')
            .replace(/^[ \t]*\{\{[\w. -]+\}\}[ \t]*$/gm, '')
            // Keep an unexpected inline value visible until the example is added.
            .replace(/\{\{\s*([\w.-]+)\s*\}\}/g, '[$1]')
            .replace(/\*\*|^#{1,6} |^[-*] /gm, '')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim()
    );
}

export function pageText({ concept, content, simulation, page, previewingDraft }, draft) {
    if (previewingDraft !== draft) throw new Error('Could not confirm the requested draft or published version.');
    if (!concept && page?.blocks) return prose(page.blocks.flatMap((block) => [block.title, block.body]));

    const slug = simulation ?? concept?.simulations[0];
    const lesson = content?.[slug];
    if (!lesson) throw new Error('No lesson on this path. Specify a single lesson or /about.');
    const headings = new Set([concept.title, lesson.title, concept.summary, lesson.summary]);
    const parts = [];
    const id = concept.slug + '/' + slug;
    const values = examples[id] ?? {};
    const order = stepOrder[id] ?? [];
    const rank = (key) => (order.includes(key) ? order.indexOf(key) : order.length);
    const blocks = Object.entries(lesson.blocks).sort(
        ([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, 'en', { numeric: true }),
    );
    for (const [key, block] of blocks) {
        if (!key.startsWith('inline-')) {
            parts.push(...[block.label, block.title, block.body].map((text) => fillSlots(text, values[key])));
        }
    }
    // The CMS stores only overrides for inline prose. Include the other paragraphs from the lesson catalog.
    const inline = new Map((catalog[id] ?? []).map(({ key, body }) => [key, body]));
    for (const [key, block] of blocks) {
        if (key.startsWith('inline-')) inline.set(key, block.body);
    }
    for (const [key, body] of inline) parts.push(fillSlots(body, values[key]));
    if (!prose(parts)) throw new Error('No lesson prose found.');
    return prose([...headings, ...parts]);
}

export async function localText(path) {
    if (path === '-') return readFileSync(0, 'utf8').trim();
    if (!/^\/(?:about|concepts\/[a-z0-9-]+(?:\/[a-z0-9-]+)?)(?:\?draft=1)?$/.test(path))
        throw new Error('Use a local path like /concepts/binomial-distribution, /about, or - for plain text.');
    const response = await fetch('http://127.0.0.1:8100' + path, {
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error('Local preview returned HTTP ' + response.status);
    const json = (await response.text()).match(
        /<script data-page="app" type="application\/json">([\s\S]*?)<\/script>/,
    )?.[1];
    if (!json) throw new Error('Missing local page content.');
    const { props } = JSON.parse(json);
    return pageText(props, path.endsWith('?draft=1'));
}

function humanPercent(record) {
    // Preserve results saved by the original API checker.
    const percent =
        record.source === 'manual'
            ? record.humanPercent
            : record.scores?.stage === 'STAGE_SUCCESS'
              ? record.scores.fraction_human * 100
              : null;
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new Error('Invalid Pangram score.');
    return percent;
}

function readRecord(file) {
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
    }
}

export function fingerprint(text) {
    if (!text.trim()) throw new Error('No prose to check.');
    return createHash('sha256').update(text).digest('hex');
}

export function lookup(text, dir = directory) {
    const sha256 = fingerprint(text);
    const saved = readRecord(join(dir, sha256 + '.json'));
    if (saved && saved.sha256 !== sha256) throw new Error('Invalid Pangram record.');
    return saved;
}

export function browserStatus({ path, props, expected, percent }, dir = directory) {
    const text = pageText(props, path.endsWith('?draft=1'));
    const sha256 = fingerprint(text);
    if (expected !== undefined && expected !== sha256) return { state: 'changed' };
    let record = lookup(text, dir);
    if (!record && expected !== undefined) {
        record = { path, sha256, source: 'manual', checkedAt: new Date().toISOString(), humanPercent: percent };
        record.passed = humanPercent(record) > 99;
        mkdirSync(dir, { recursive: true, mode: 0o700 });
        writeFileSync(join(dir, sha256 + '.json'), JSON.stringify(record, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    }
    if (!record) return { state: 'unchecked', sha256, text };
    const human = humanPercent(record);
    return { state: 'scored', sha256, text, percent: human, passed: human > 99, checkedAt: record.checkedAt };
}

function report(path, record) {
    const percent = humanPercent(record);
    const ok = percent > 99;
    console.log(
        ok ? 'PASS' : 'BLOCK',
        path,
        '(saved)',
        record.checkedAt,
        '· human',
        percent + '%',
        '·',
        record.source === 'manual' ? 'manual' : 'API',
        '·',
        record.sha256.slice(0, 12),
    );
    return ok;
}

async function main(args) {
    if (args.length === 1 && args[0] === '--browser') {
        const input = JSON.parse(readFileSync(0, 'utf8'));
        const { anagramInstalled } = await import('./anagram.mjs');
        console.log(JSON.stringify({ ...browserStatus(input), anagramInstalled: anagramInstalled() }));
        return;
    }
    if (args.length === 1 && args[0] === '--history') {
        mkdirSync(directory, { recursive: true, mode: 0o700 });
        const records = readdirSync(directory)
            .filter((file) => file.endsWith('.json'))
            .map((file) => readRecord(join(directory, file)))
            .filter((record) => record?.scores || record?.source === 'manual')
            .sort((a, b) => a.checkedAt.localeCompare(b.checkedAt));
        for (const record of records) report(record.path, record);
        console.log(records.length, 'saved results. History only.');
        return;
    }
    const preview = args[0] === '--preview';
    if (preview) args.shift();
    if (!args.length || (args.includes('-') && args.length !== 1))
        throw new Error('Usage: npm run pangram:check -- [--preview] /concepts/... [/about ...] or -');
    const documents = [];
    for (const path of new Set(args)) {
        const text = await localText(path);
        if (!text) throw new Error('Empty document.');
        documents.push({ path, text });
    }
    if (preview) {
        for (const { path, text } of documents) console.log(path, '\n\n' + text);
        console.log('Preview only. No Pangram check performed.');
        return;
    }
    for (const { path, text } of documents) {
        const record = lookup(text);
        if (!record) {
            console.error('BLOCK', path, '· No saved score for this copy. Use Check with Pangram on the local page.');
            process.exitCode = 1;
        } else if (!report(path, record)) process.exitCode = 1;
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main(process.argv.slice(2)).catch((error) => {
        console.error('BLOCK', error instanceof SyntaxError ? 'Unreadable response.' : error.message);
        process.exitCode = 1;
    });
}
