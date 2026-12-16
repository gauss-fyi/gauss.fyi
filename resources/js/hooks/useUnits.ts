import { createContext, useContext, useSyncExternalStore } from 'react';
import type { UnitSystem } from '@/lib/units';

export const UnitPage = createContext('');
const prefix = 'gauss.units.';
const listeners = new Set<() => void>();
const session = new Map<string, UnitSystem>();

function read(key: string): UnitSystem {
    const saved = session.get(key);
    if (saved) return saved;
    try {
        return localStorage.getItem(key) === 'metric' ? 'metric' : 'us';
    } catch {
        return 'us';
    }
}
function notify() {
    for (const listener of listeners) listener();
}
function onStorage(event: StorageEvent) {
    if (event.key === null || event.key.startsWith(prefix)) notify();
}
function subscribe(listener: () => void) {
    if (!listeners.size) window.addEventListener('storage', onStorage);
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
        if (!listeners.size) window.removeEventListener('storage', onStorage);
    };
}
export function useSetUnits() {
    const key = prefix + useContext(UnitPage);
    return (units: UnitSystem) => {
        try {
            localStorage.setItem(key, units);
            session.delete(key);
        } catch {
            session.set(key, units);
        }
        notify();
    };
}
export function useUnits(page?: string): UnitSystem {
    const current = useContext(UnitPage);
    const key = prefix + (page ?? current);
    return useSyncExternalStore(
        subscribe,
        () => read(key),
        () => 'us',
    );
}
