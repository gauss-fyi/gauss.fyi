import { useEffect, useEffectEvent } from 'react';

export function useSaveShortcut(save: () => void) {
    const onSave = useEffectEvent(save);

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (
                event.defaultPrevented ||
                event.isComposing ||
                !(event.metaKey || event.ctrlKey) ||
                event.shiftKey ||
                event.altKey ||
                event.key.toLowerCase() !== 's'
            )
                return;

            event.preventDefault();
            if (!event.repeat) onSave();
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);
}
