// Refresh the downloads with npm run examples:refresh -- /path/to/gauss-fyi-examples.
// Without a path, check the committed ZIPs independently of the three source repositories.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { examples } from '../resources/js/lib/reproductions.ts';
import { O_RINGS } from '../resources/js/lib/logit.ts';
import { AGE, FEMALE, SYSTOLIC } from '../resources/js/lib/nhanes-blood-pressure.ts';

const parent = process.argv[2] === '--refresh' ? process.argv[3] : undefined;
if (process.argv[2] && !parent) throw new Error('Supply the parent directory of the example repositories.');
const extensions = { r: 'R', python: 'py', stata: 'do' };
const data = {
    'blood-pressure': [
        'female,age,systolic',
        ...AGE.map((age, i) => [FEMALE[i], age, SYSTOLIC[i].toFixed(1)].join(',')),
    ],
    'o-ring-data': [
        'temperature,distressed',
        ...Array.from(O_RINGS.x, (temperature, i) => [temperature, O_RINGS.y[i]].join(',')),
    ],
};

for (const [example, languages] of Object.entries(examples)) {
    const rows = data[example];
    for (const language of languages) {
        const extension = extensions[language];
        const archive = `public/examples/${example}-${language}.zip`;
        const files = ['README.md', 'data.csv', `fit.${extension}`].map((file) => `${example}/${file}`);
        if (parent) {
            mkdirSync('public/examples', { recursive: true });
            const repo = join(parent, `examples-${language}`);
            execFileSync('git', [
                '-C',
                repo,
                'archive',
                '--format=zip',
                '--output=' + join(process.cwd(), archive),
                'HEAD',
                ...files,
            ]);
        }

        const entries = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trim().split('\n');
        assert.deepEqual(entries.filter((name) => !name.endsWith('/')).sort(), files.sort(), archive);
        const csv = execFileSync('unzip', ['-p', archive, `${example}/data.csv`], { encoding: 'utf8' });
        assert.ok(csv === rows.join('\n') + '\n', `${archive} data differ from the walkthrough`);
        console.log(`${archive} matches all ${rows.length - 1} observations`);
    }
}
