import { execFileSync } from 'node:child_process';
import { accessSync, constants, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fingerprint, pageText } from './pangram.mjs';

const executable = join(homedir(), '.local', 'bin', 'anagram');
const revision = '68493e3c88e4ff439c3d73a3d28a55f0ba00657c';
const directory = join(homedir(), '.local', 'share', 'gauss.fyi', 'anagram', `ettin-${revision.slice(0, 7)}-v1`);

// Check the local installation without launching Python or downloading weights on page load.
export function anagramInstalled(bin = executable, cache = process.env.HF_HUB_CACHE) {
    const home = process.env.HF_HOME || join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'huggingface');
    const hub = cache || process.env.HUGGINGFACE_HUB_CACHE || join(home, 'hub');
    const snapshot = join(hub, 'models--cal-data-audit--anagram-detector', 'snapshots', revision);
    try {
        accessSync(bin, constants.X_OK);
        for (const file of [
            'config.json',
            'crf.json',
            'head.safetensors',
            'backbone/config.json',
            'backbone/model.safetensors',
            'tokenizer/tokenizer.json',
            'tokenizer/tokenizer_config.json',
            'tokenizer/special_tokens_map.json',
        ]) {
            accessSync(join(snapshot, file), constants.R_OK);
        }
        return true;
    } catch {
        return false;
    }
}

function detect(text) {
    const output = execFileSync(executable, ['detect', '-', '--assume-english'], {
        input: text,
        encoding: 'utf8',
        timeout: 90_000,
        maxBuffer: 16 * 1024 * 1024,
        env: { ...process.env, HF_HUB_OFFLINE: '1', HF_HUB_DISABLE_TELEMETRY: '1', HF_HUB_DISABLE_IMPLICIT_TOKEN: '1' },
    });
    return JSON.parse(output);
}

export function review({ path, props, expected }, dir = directory, run = detect) {
    const text = pageText(props, path.endsWith('?draft=1'));
    const hash = fingerprint(text);
    if (hash !== expected) return { state: 'changed' };
    const file = join(dir, hash + '.json');
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }

    const result = run(text);
    // Anagram indexes Unicode code points. The browser selects UTF-16 offsets.
    const offsets = [0];
    for (const char of text) offsets.push(offsets.at(-1) + char.length);
    const ranges = [];
    for (const passage of result.passages ?? []) {
        for (const { label, source_ranges } of passage.segments) {
            if (label !== 'AG' && label !== 'AA') continue;
            for (const [start, end] of source_ranges) {
                if (start >= 0 && start < end && end < offsets.length)
                    ranges.push({ start: offsets[start], end: offsets[end], label });
            }
        }
    }
    const review = {
        state: 'reviewed',
        verdict: result.verdict,
        aiShare: result.ai_share,
        coverage: result.coverage.retained_fraction,
        ranges,
    };
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(file, JSON.stringify(review), { mode: 0o600 });
    return review;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    console.log(JSON.stringify(review(JSON.parse(readFileSync(0, 'utf8')))));
}
