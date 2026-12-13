import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { type ThemeChoice, setTheme, storedTheme, subscribeToTheme } from '@/lib/theme';

const OPTIONS: { value: ThemeChoice; label: string; icon: string }[] = [
    {
        value: 'light',
        label: 'Light',
        icon: 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    },
    { value: 'system', label: 'System', icon: 'M4 5h16v11H4zM9 20h6M12 16v4' },
    { value: 'dark', label: 'Dark', icon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z' },
];

function ThemeIcon({ path, size = 15 }: { path: string; size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="fill-none stroke-current">
            <path d={path} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

// Light, system, or dark. Defaults to the system's scheme.
export function ThemeSwitch() {
    // The server renders "system"; the stored choice shows after hydration.
    const choice = useSyncExternalStore(subscribeToTheme, storedTheme, () => 'system' as ThemeChoice);

    const [open, setOpen] = useState(false);
    const picker = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const current = OPTIONS.find((option) => option.value === choice)!;

    useEffect(() => {
        if (!open) return;
        picker.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
        const dismiss = (event: Event) => {
            if (event.target instanceof Node && !picker.current?.contains(event.target)) setOpen(false);
        };
        document.addEventListener('pointerdown', dismiss);
        document.addEventListener('focusin', dismiss);
        return () => {
            document.removeEventListener('pointerdown', dismiss);
            document.removeEventListener('focusin', dismiss);
        };
    }, [open]);

    function close() {
        if (!open) return;
        setOpen(false);
        trigger.current?.focus();
    }

    return (
        <div
            ref={picker}
            className="relative"
            onKeyDown={(event) => {
                if (event.key === 'Escape') close();
            }}
        >
            <button
                ref={trigger}
                type="button"
                aria-expanded={open}
                aria-controls="theme-options"
                aria-label={`Color theme: ${current.label}`}
                onClick={() => setOpen(!open)}
                className="-mr-3 grid size-11 place-items-center rounded-full text-ink-2 hover:text-ink lg:hidden"
            >
                <ThemeIcon path={current.icon} size={20} />
            </button>
            <div
                id="theme-options"
                role="radiogroup"
                aria-label="Color theme"
                className={`flex items-center gap-0.5 rounded-full border border-rule p-0.5 max-lg:absolute max-lg:top-full max-lg:right-0 max-lg:mt-2 max-lg:bg-card max-lg:shadow-lg ${open ? '' : 'max-lg:hidden'}`}
            >
                {OPTIONS.map((option, index) => {
                    const active = option.value === choice;
                    return (
                        <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            tabIndex={active ? 0 : -1}
                            aria-label={option.label}
                            title={option.label}
                            onClick={() => {
                                setTheme(option.value);
                                close();
                            }}
                            onKeyDown={(event) => {
                                const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
                                if (!step) return;
                                event.preventDefault();
                                const next = (index + step + OPTIONS.length) % OPTIONS.length;
                                setTheme(OPTIONS[next].value);
                                picker.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next].focus();
                            }}
                            className={`grid size-10 shrink-0 place-items-center rounded-full lg:size-7 ${active ? 'bg-paper-2 text-ink' : 'text-ink-3 hover:text-ink'}`}
                        >
                            <ThemeIcon path={option.icon} />
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
