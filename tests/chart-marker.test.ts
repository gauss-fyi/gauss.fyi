import { expect, test } from 'vite-plus/test';

import { LABEL_CHAR, placeMarkers } from '../resources/js/components/viz/ChartMarker';

test.each([
    [816, 258, 175],
    [320, 100, 101],
    [320, 100, 100],
    [240, 50, 190],
    [240, 190, 200],
])('reference labels clear both lines at width %i, population %i and average %i', (width, population, average) => {
    const markers = placeMarkers(
        [
            { at: population, tone: 'gold', label: 'Population 3' },
            { at: average, tone: 'ink', label: 'Average 1.90' },
        ],
        width,
    );
    expect(markers[0].row).not.toBe(markers[1].row);
    for (const label of markers) {
        const start = label.side === 'left' ? label.at - 6 - label.label.length * LABEL_CHAR : label.at + 6;
        const end = start + label.label.length * LABEL_CHAR;
        expect(start).toBeGreaterThanOrEqual(0);
        expect(end).toBeLessThanOrEqual(width);
        for (const line of markers) {
            if (line.belowLabels || line.row > label.row) continue;
            expect(line.at < start || line.at > end).toBe(true);
        }
    }
});
