import type { ReactNode } from 'react';
import { examples } from '@/lib/reproductions';

const languages = { r: 'R', python: 'Python', stata: 'Stata' };

export function ReproduceAnalysis({ example, children }: { example: keyof typeof examples; children: ReactNode }) {
    return (
        <details className="mt-2 text-sm text-ink-2">
            <summary className="cursor-pointer font-semibold text-ink">Reproduce this analysis</summary>
            {children}
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                {examples[example].map((language) => (
                    <li key={language}>
                        <a
                            href={`/examples/${example}-${language}.zip`}
                            download
                            className="inline-block py-1 font-medium underline underline-offset-4 hover:text-ink"
                        >
                            {languages[language]} (.zip)
                        </a>
                    </li>
                ))}
            </ul>
        </details>
    );
}
