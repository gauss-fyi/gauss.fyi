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
const prop = (node, key) => node?.properties?.find((p) => p.name?.getText() === key)?.initializer;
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
    function add(name, children, kind) {
        const { source } = lessonTemplate(children, 'Tex');
        if (!name || !source.trim() || blocks.some((b) => b.key === 'inline-' + name))
            throw Error(`${page}: missing or duplicate block ${name}`);
        if (name.startsWith('heading-') && kind === 'Text') kind = 'Heading';
        if (name.startsWith('hint-')) kind = 'Hint';
        blocks.push({ key: 'inline-' + name, kind, body: source.trim() });
    }
    function visit(node) {
        const tag = element(node);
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
        if (tag === 'VarianceCorrection') visit(parse('VarianceCorrection'));
        ts.forEachChild(node, visit);
    }
    const module = parse(walkthrough + 'Walkthrough');
    visit(module);
    if (!stepCount || (seeded && seeded !== stepCount))
        throw Error(page + ': check the CMS blocks for all ' + stepCount + ' steps');

    return blocks;
}

const catalog = Object.fromEntries(Object.entries(pages).map(([page, name]) => [page, collect(page, name)]));
for (const file of readdirSync(directory)) {
    if (!file.endsWith('.tsx') || visited.has(file.slice(0, -4)) || file === 'Walkthrough.tsx') continue;
    if (file.endsWith('Walkthrough.tsx') || readFileSync(directory + '/' + file, 'utf8').includes('<LessonText'))
        throw Error(file + ': register the lesson in scripts/lesson-blocks.mjs');
}
const json = JSON.stringify(catalog, null, 4) + '\n';
if (process.argv.includes('--check')) {
    if (readFileSync(output, 'utf8') !== json)
        throw Error('Stale lesson blocks. Run npm run lessons:build and commit the result.');
} else writeFileSync(output, json);
