import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createElement, Fragment } from 'react';
import ts from 'typescript';
import { lessonTemplate } from '../resources/js/lib/lessonTemplate.ts';

const directory = 'resources/js/components/concept';
const output = 'resources/lesson-blocks.json';
// Only captions, instructions and conditional text live in JSX. Each lesson step is a CMS record.
const pages = {
    'standard-deviation/spread': 'Spread',
    'covariance/paired-data': 'Covariance',
    'correlation/pearson': 'Correlation',
    'degrees-of-freedom/free-values': 'Freedom',
    'normal-distribution/bell-curve': 'NormalDistribution',
    'normal-curve/formula': 'NormalCurve',
    'student-t/overview': 'StudentOverview',
    't-distribution/formula': 'StudentT',
    'why-t/cat-whiskers': 'CatT',
    'why-t/sampling-error': 'WhyT',
    'why-t-draft/sampling-error': 'WhyTDraft',
    'normal-distributions-in-nature/genetics': 'Genetics',
    'normal-distributions-in-nature/measurement': 'Measurement',
    'normal-distributions-in-nature/diffusion': 'Diffusion',
    'sampling-distribution/sample-means': 'CatSampling',
    'law-of-large-numbers/overview': 'LawOfLargeNumbers',
    'central-limit-theorem/sample-means': 'CentralLimit',
    'when-the-clt-fails/examples': 'CentralLimitCases',
    'confidence-intervals/mean': 'ConfidenceIntervals',
    'p-values/null-hypothesis': 'PValues',
    'sampling-distributions/averages': 'Averages',
    'linear-regression/heights': 'Regression',
    'interaction-effects/blood-pressure': 'Interaction',
    'odds-ratio-collapsibility/trial': 'Collapsibility',
    'marginalization/treatment-study': 'Marginalization',
    'logit/log-odds': 'Logit',
    'bayes-rule/librarian-or-farmer': 'Bayes',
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
    const components = new Set();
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
        if (ts.isObjectLiteralExpression(node) && prop(node, 'title') && prop(node, 'figure')) {
            stepCount++;
        }
        if (
            ['"p"', '"li"', '"h2"', '"h3"', '"h4"'].includes(tag) &&
            !prop(node.arguments[1], 'role') &&
            node.arguments.slice(2).some((n) => ts.isStringLiteral(n) && n.text.trim())
        ) {
            const inSeededBody = ts.findAncestor(
                node,
                (n) => ts.isPropertyAssignment(n) && n.name.getText() === 'body',
            );
            if (!inSeededBody) throw Error(page + ': wrap lesson prose in LessonText: ' + node.getText().slice(0, 110));
        }
        if (tag === 'CatUncertainty') visit(parse('CatUncertainty'));
        if (tag === 'CatCoverage') visit(parse('CatPrecision'));
        if (tag === 'PopulationEditor' && !components.has(tag)) {
            components.add(tag);
            visit(parse('CatPopulation'));
        }
        if (tag === 'VarianceExperiment') {
            visit(parse('VarianceExample'));
            visit(parse('VarianceExperiment'));
        }
        ts.forEachChild(node, visit);
    }
    const module = parse(walkthrough + 'Walkthrough');
    visit(module);
    if (!stepCount) throw Error(page + ': missing steps');
    return blocks;
}

const catalog = Object.fromEntries(Object.entries(pages).map(([page, name]) => [page, collect(page, name)]));
// Shared walkthroughs contain both common text and passages specific to one distribution.
for (const [family, kinds] of [
    ['Discrete', ['binomial', 'geometric', 'poisson']],
    ['Continuous', ['beta', 'gamma', 'chi-square', 'weibull', 'cauchy']],
]) {
    const blocks = collect(family, family + 'Distribution');
    for (const kind of kinds) {
        catalog[kind + '-distribution/overview'] = blocks.filter(({ key }) => {
            if (kind === 'binomial' && key === 'inline-discrete-tail') return false;
            if ((kind === 'beta' || kind === 'cauchy') && key === 'inline-continuous-tail') return false;
            return key.startsWith('inline-' + kind + '-') || key.startsWith('inline-' + family.toLowerCase() + '-');
        });
    }
}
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
