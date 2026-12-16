import { Sketch, sketch } from './rough';

interface MarkerSpec {
    at: number;
    tone: 'gold' | 'ink';
    label: string;
    dashed?: boolean;
}

interface PlacedMarker extends MarkerSpec {
    // Labels sit on two rows. A marker's line starts at its own row, so it never crosses the label above it.
    row: number;
    side: 'left' | 'right';
    belowLabels?: boolean;
}

export const LABEL_CHAR = 7.3;
const LABEL_GAP = 6;

// Places up to two labeled lines so that no label covers a line or the other
// label: the labels sit on different rows, and each goes on the side of its
// line away from the other line. A label that would run off the chart moves to
// the other side and takes the top row, where the other line does not reach.
export function placeMarkers(markers: MarkerSpec[], width: number): PlacedMarker[] {
    const fits = (marker: MarkerSpec, side: 'left' | 'right') => {
        const span = LABEL_GAP + marker.label.length * LABEL_CHAR;
        return side === 'left' ? marker.at - span >= 0 : marker.at + span <= width;
    };

    // Long labels on small screens may need the space on both sides of their line.
    if (markers.some((marker) => !fits(marker, 'left') && !fits(marker, 'right'))) {
        return markers.map((marker, row) => ({
            ...marker,
            row,
            side: fits(marker, 'right') ? 'right' : 'left',
            belowLabels: true,
        }));
    }

    if (markers.length < 2) {
        return markers.map((marker) => ({ ...marker, row: 0, side: fits(marker, 'right') ? 'right' : 'left' }));
    }

    const [first, second] = markers;
    const [leftmost, rightmost] = first.at <= second.at ? [first, second] : [second, first];
    // Near opposite edges both labels face inward. Start both lines below the text.
    if (!fits(leftmost, 'left') && !fits(rightmost, 'right')) {
        return markers.map((marker) => ({
            ...marker,
            row: marker === leftmost ? 0 : 1,
            side: marker === leftmost ? 'right' : 'left',
            belowLabels: true,
        }));
    }

    const placed: PlacedMarker[] = fits(rightmost, 'right')
        ? [
              { ...leftmost, row: 0, side: fits(leftmost, 'left') ? 'left' : 'right' },
              { ...rightmost, row: 1, side: 'right' },
          ]
        : [
              { ...rightmost, row: 0, side: 'left' },
              { ...leftmost, row: 1, side: 'left' },
          ];

    // Keep the caller's order, so each marker keeps its place in the document.
    return markers.map((marker) => placed.find((p) => p.tone === marker.tone) ?? placed[0]);
}

export function ChartMarker({
    at,
    row,
    side,
    tone,
    label,
    dashed,
    belowLabels,
    base,
}: PlacedMarker & { base: number }) {
    const span = label.length * LABEL_CHAR;
    // A label wider than the space beside its line is pulled back inside the chart.
    const start = side === 'right' ? at + LABEL_GAP : Math.max(0, at - LABEL_GAP - span);

    return (
        <g>
            <Sketch
                drawable={sketch.line(at, belowLabels ? 34 : 4 + row * 18, at, base + 3, {
                    strokeWidth: 2,
                    disableMultiStroke: dashed,
                })}
                dashed={dashed}
                stroke={tone}
            />
            <text
                x={start}
                y={12 + row * 18}
                className={`${tone === 'gold' ? 'fill-gold' : 'fill-ink'} font-mono text-[12px]`}
            >
                {label}
            </text>
        </g>
    );
}
