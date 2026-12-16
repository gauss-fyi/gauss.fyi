import { useSyncExternalStore } from 'react';
import type { UnitSystem } from '@/lib/units';

const key = 'gauss.units';
const listeners = new Set<() => void>();
let session: UnitSystem | undefined;

function read(): UnitSystem {
    if (session) return session;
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
    if (event.key === key || event.key === null) notify();
}
function subscribe(listener: () => void) {
    if (!listeners.size) window.addEventListener('storage', onStorage);
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
        if (!listeners.size) window.removeEventListener('storage', onStorage);
    };
}
export function setUnits(units: UnitSystem) {
    try {
        localStorage.setItem(key, units);
        session = undefined;
    } catch {
        session = units;
    }
    notify();
}
export function useUnits(): UnitSystem {
    return useSyncExternalStore(subscribe, read, () => 'us');
}
