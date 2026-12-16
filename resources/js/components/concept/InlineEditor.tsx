import { usePage } from '@inertiajs/react';
import { lazy, type ReactNode, Suspense, useState } from 'react';

import { UnitPage } from '@/hooks/useUnits';
import type { ConceptPageProps } from '@/types/concept';

import { Editing, type TextEdit } from './EditText';

const EditDialog = lazy(() => import('./EditDialog'));

const StepDialog = lazy(() => import('./StepDialog'));

export function InlineEditor({ children }: { children: ReactNode }) {
    const { props, component } = usePage();
    const { concept, simulation, content, previewingDraft, exploration } = props as Partial<ConceptPageProps>;
    const [editing, open] = useState<TextEdit>();
    const about = component === 'About';
    const slug = about ? 'site' : concept?.slug;
    const example = (exploration?.state as { example?: string } | undefined)?.example;
    const name = about
        ? 'about'
        : (simulation ?? concept?.simulations.find((id) => id === example) ?? concept?.simulations[0]);
    const page = name ? content?.[name] : undefined;
    const enabled = props.isEditor === true && !previewingDraft && !!slug && !!name && (about || !!page);
    const path = slug + '/' + name;
    return (
        <Editing.Provider value={{ page, open: enabled ? open : undefined }}>
            <UnitPage.Provider value={path}>{children}</UnitPage.Provider>
            {enabled && editing && (
                <Suspense fallback={<p role="status">Opening editor…</p>}>
                    {editing.field === 'step' ? (
                        <StepDialog path={path} stepKey={editing.blockKey} close={() => open(undefined)} />
                    ) : (
                        <EditDialog
                            edit={editing}
                            url={`/admin/concepts/${slug}/${name}/inline`}
                            close={() => open(undefined)}
                        />
                    )}
                </Suspense>
            )}
        </Editing.Provider>
    );
}
