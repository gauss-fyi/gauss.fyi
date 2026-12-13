import { useLayoutEffect, useRef, useState } from 'react';

// Tracks an element's width, so charts redraw at their real size.
export function useWidth<T extends HTMLElement>(fallback = 640) {
    const ref = useRef<T>(null);
    const [width, setWidth] = useState(fallback);

    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return;

        // Measure before first paint. A worker can mount a new plot after the
        // rest of the step is visible, before the first ResizeObserver callback.
        if (element.clientWidth > 0) setWidth(element.clientWidth);

        const observer = new ResizeObserver(([entry]) => {
            // Hidden plots have no usable scale until their container becomes visible.
            const pixels = Math.floor(entry.contentRect.width);
            if (pixels > 0) setWidth(pixels);
        });
        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    return [ref, width] as const;
}
