import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createElement, Fragment } from 'react';
import ts from 'typescript';
import { lessonTemplate } from '../resources/js/lib/lessonTemplate.ts';

const directory = 'resources/js/components/concept';
const output = 'resources/lesson-blocks.json';
// Older walkthroughs already have one CMS block per step. Their figures and
// the newer, interleaved lessons also contain individually editable text.
const pages = {
    'standard-deviation/spread': 'Spread',
    'covariance/paired-data': 'Covariance',
    'degrees-of-freedom/free-values': 'Freedom',
    'normal-distributions-in-nature/genetics': 'Genetics',
    'normal-distributions-in-nature/measurement': 'Measurement',
    'normal-distributions-in-nature/diffusion': 'Diffusion',
    'sampling-distributions/averages': 'Averages',
    'linear-regression/heights': 'Regression',
    'interaction-effects/blood-pressure': 'Interaction',
    'odds-ratio-collapsibility/trial': 'Collapsibility',
    'marginalization/treatment-study': 'Marginalization',
    'logit/log-odds': 'Logit',
    'bayes-rule/librarian-or-farmer': 'Bayes',
};
const seededSteps = {
    Genetics: 7,
    Measurement: 7,
    Diffusion: 8,
    Averages: 13,
    Regression: 10,
    Interaction: 6,
    Collapsibility: 8,
    Marginalization: 8,
    Logit: 10,
    Bayes: 8,
};
const visited = new Set();
const layouts = {};

const liveValues = {
    'spread-denotes-the-ndex-for-each': ['italicI'],
    'spread-the-variance-is-in-squared': ['squaredUnit'],
    'spread-many-textbooks-and-statistical-programs': ['df'],
    'covariance-each-is-a-point-its': ['subject', 'xMeasure', 'yMeasure'],
    'freedom-we-draw-a-random-sample': ['sampleSize'],
    'freedom-we-calculate-a-mean-of': ['sampleMean', 'unit'],
    'freedom-the-sample-mean-is': ['sampleMean', 'unit'],
    'freedom-but-wait-when-calculating-the': ['firstStepLink'],
    'variance-example-suppose-the-population-mean-is': ['populationMean'],
    'variance-example-in-samples-2-and-4': ['samplingError', 'innerDecrease', 'outerDecrease'],
    'variance-experiment-with-observations-per-sample-dividing': [
        'sampleSize',
        'divisor',
        'expectedEstimate',
        'expectedMiss',
    ],
    'variance-correction-let-s-go-back-to': ['exampleMean'],
    'variance-correction-for-sample-2-we-get': [
        'populationSS',
        'referenceMean',
        'sampleSS',
        'sampleMean',
        'difference',
    ],
    'variance-correction-let-s-work-out-where': ['firstObservation'],
    'variance-correction-first-we-subtract-the-sample': ['residual'],
    'variance-correction-then-we-add-the-sampling': ['error'],
    'variance-correction-the-average-of-the-sample': ['samplingDistribution'],
    'variance-correction-suppose-we-draw-samples-of': ['mean', 'expectedSum', 'observedSum'],
    'variance-correction-our-sample-mean-is-so': ['observedMean'],
};

// TypeScript handles JSX whitespace, escapes and entities. Read the emitted
// element tree without executing a lesson or evaluating any live expressions.
function parse(file) {
    visited.add(file);
    const source = readFileSync(`${directory}/${file}.tsx`, 'utf8');
    const { outputText } = ts.transpileModule(source, {
        fileName: file + '.tsx',
        compilerOptions: {
            target: ts.ScriptTarget.ESNext,
            jsx: ts.JsxEmit.React,
            jsxFactory: 'jsx',
            jsxFragmentFactory: 'Fragment',
        },
    });
    return ts.createSourceFile(file + '.js', outputText, ts.ScriptTarget.ESNext, true);
}

const element = (node) =>
    ts.isCallExpression(node) && node.expression.getText() === 'jsx' && node.arguments[0].getText();
const prop = (node, key) => node?.properties?.find((p) => p.name?.text === key)?.initializer;
function child(node) {
    if (ts.isStringLiteralLike(node)) return node.text;
    if (
        ts.isTaggedTemplateExpression(node) &&
        node.tag.getText() === 'String.raw' &&
        ts.isNoSubstitutionTemplateLiteral(node.template)
    )
        return node.template.rawText;
    const tag = element(node);
    if (tag === 'Fragment' || tag === 'Tex' || tag === '"strong"') {
        return createElement(
            tag === 'Fragment' ? Fragment : tag === 'Tex' ? 'Tex' : 'strong',
            null,
            ...node.arguments.slice(2).map(child),
        );
    }
    return createElement('slot');
}

function collect(page, walkthrough) {
    const blocks = [];
    let stepCount = 0;
    const seeded = seededSteps[walkthrough];
    const steps = [];
    let body;
    const slot = (name, tex) => body.push({ slot: name, tex });
    function add(name, children, kind) {
        const { source } = lessonTemplate(children, 'Tex');
        if (!name || !source.trim() || blocks.some((b) => b.key === 'inline-' + name))
            throw Error(`${page}: missing or duplicate block ${name}`);
        if (name.startsWith('heading-') && kind === 'Text') kind = 'Heading';
        if (name.startsWith('hint-')) kind = 'Hint';
        blocks.push({ key: 'inline-' + name, kind, body: source.trim() });
        if (!body || name.startsWith('hint-')) return;
        // These depend on the current controls or appear inside a disclosure.
        // Keep them with the other figure copy rather than in the main narrative.
        if (
            [
                'variance-example-all-five-sample-means-equal',
                'variance-experiment-for-this-sample-the-sum',
                'variance-experiment-click-play-to-watch-the',
            ].includes(name)
        )
            return;
        const values = liveValues[name];
        if ((values?.length ?? 0) !== (source.match(/{{value\d+}}/g)?.length ?? 0))
            throw Error(page + ': name the live values for ' + name);
        const prefix =
            kind === 'Heading'
                ? '### '
                : kind === 'List item'
                  ? body.at(-1)?.prefix === '1. '
                      ? '2. '
                      : '1. '
                  : undefined;
        if (!prefix && !values) blocks.at(-1).allow_empty = true;
        body.push({ key: 'inline-' + name, prefix, values });
        if (name === 'heading-deviations-from-the-sample-mean') slot('deviationChart');
    }
    function visit(node) {
        const tag = element(node);
        if (body) {
            if (ts.isIdentifier(node) && node.text === 'sampleControls') slot('sampleControls');
            // A named JSX element occupies a fixed place in the lesson. Copy
            // literal math for previews but never evaluate arbitrary expressions.
            const name = tag && prop(node.arguments[1], 'data-lesson-slot')?.text;
            if (name) {
                const lines = prop(node.arguments[1], 'lines')?.elements?.map(child);
                const tex =
                    tag === 'Tex'
                        ? child(node.arguments[2])
                        : lines?.every((line) => typeof line === 'string')
                          ? String.raw`\begin{aligned}${lines.join(String.raw`\\[8pt]`)}\end{aligned}`
                          : undefined;
                slot(name, typeof tex === 'string' ? tex : undefined);
                return;
            }
            if (
                ['DataFrame', 'Derivation', '"table"'].includes(tag) ||
                (tag === 'Tex' && prop(node.arguments[1], 'display'))
            )
                throw Error(page + ': name this element with data-lesson-slot: ' + node.getText().slice(0, 80));
        }
        if (tag === 'LessonText') {
            const [, props, ...parts] = node.arguments;
            const as = prop(props, 'as')?.text;
            add(
                prop(props, 'name')?.text,
                parts.length === 1 ? child(parts[0]) : parts.map(child),
                as === 'h3' || as === 'h4' ? 'Heading' : as === 'li' ? 'List item' : 'Text',
            );
        }
        if (tag === 'Field') {
            const props = node.arguments[1];
            const name = prop(props, 'editKey')?.text;
            if (name) {
                add('heading-' + name, child(prop(props, 'heading')), 'Heading');
                const hint = prop(props, 'hint');
                if (hint) add('hint-' + name, child(hint), 'Hint');
            } else if (!prop(props, 'heading')?.getText().includes('LessonText'))
                throw Error(page + ': Field needs an editKey');
        }
        if (ts.isObjectLiteralExpression(node) && prop(node, 'title') && prop(node, 'body') && prop(node, 'figure')) {
            stepCount++;
            if (!seeded) {
                const key = prop(node, 'blockKey')?.text ?? 'step-' + stepCount;
                add('label-' + key, prop(node, 'label')?.text, 'Sidebar label');
                add('heading-' + key, prop(node, 'title')?.text, 'Step heading');
                body = [];
                steps.push({ key, body });
                visit(prop(node, 'body'));
                // These two steps continue the narrative below the first figure.
                if (walkthrough !== 'Freedom' || !['step-3', 'variance-bias'].includes(key)) body = undefined;
                visit(prop(node, 'figure'));
                body = undefined;
                return;
            }
        }
        if (
            ['"p"', '"li"', '"h2"', '"h3"', '"h4"'].includes(tag) &&
            !prop(node.arguments[1], 'role') &&
            node.arguments.slice(2).some((n) => ts.isStringLiteral(n) && n.text.trim())
        ) {
            const inSeededBody =
                seeded && ts.findAncestor(node, (n) => ts.isPropertyAssignment(n) && n.name.getText() === 'body');
            if (!inSeededBody) throw Error(page + ': wrap lesson prose in LessonText: ' + node.getText().slice(0, 110));
        }
        if (tag === 'VarianceExample' || tag === 'VarianceMath') {
            const module = parse('VarianceExample');
            visit(module.statements.find((s) => ts.isFunctionDeclaration(s) && s.name.text === tag));
        }
        if (tag === 'VarianceExperiment') visit(parse('VarianceExperiment'));
        if (tag === 'VarianceCorrection')
            visit(
                parse('VarianceCorrection').statements.find((s) => ts.isFunctionDeclaration(s) && s.name.text === tag),
            );
        ts.forEachChild(node, visit);
    }
    const module = parse(walkthrough + 'Walkthrough');
    visit(module);
    if (!stepCount || (seeded && seeded !== stepCount))
        throw Error(page + ': check the CMS blocks for all ' + stepCount + ' steps');

    // The same results component renders both experiments. Place its text in
    // the order readers see it, even though the JSX is inside a loop.
    const variance = steps.find((s) => s.key === 'variance-bias')?.body;
    if (variance) {
        const index = (name) => {
            const position = variance.findIndex((p) => p.key === 'inline-variance-experiment-' + name);
            if (position < 0) throw Error(page + ': missing variance experiment paragraph ' + name);
            return position;
        };
        const [summary] = variance.splice(index('with-observations-per-sample-dividing'), 1);
        variance.splice(index('correcting-the-bias'), 0, { slot: 'varianceSimulation' }, summary);
        variance.splice(index('even-with-small-samples-dividing'), 0, { slot: 'correctedSimulation' });
    }
    for (const step of steps) {
        const names = step.body.flatMap((part) => part.slot ?? part.values ?? []);
        if (names.length !== new Set(names).size) throw Error(page + ': duplicate slot in ' + step.key);
    }
    layouts[page] = { stepCount, steps };
    return blocks;
}

const catalog = Object.fromEntries(Object.entries(pages).map(([page, name]) => [page, collect(page, name)]));
for (const file of readdirSync(directory)) {
    if (!file.endsWith('.tsx') || visited.has(file.slice(0, -4)) || file === 'Walkthrough.tsx') continue;
    if (file.endsWith('Walkthrough.tsx') || readFileSync(directory + '/' + file, 'utf8').includes('<LessonText'))
        throw Error(file + ': register the lesson in scripts/lesson-blocks.mjs');
}
for (const [path, data] of [
    [output, catalog],
    ['resources/lesson-steps.json', layouts],
]) {
    const json = JSON.stringify(data, null, 4) + '\n';
    if (process.argv.includes('--check')) {
        if (readFileSync(path, 'utf8') !== json)
            throw Error('Stale lesson blocks. Run npm run lessons:build and commit the result.');
    } else writeFileSync(path, json);
}
