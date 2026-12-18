import { type ReactNode, type PointerEvent, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { Moments, SampleMoments } from '@/lib/examples';
import { binCount, binCounts, binOf } from '@/lib/histogram';

import { ChartMarker, LABEL_CHAR, placeMarkers } from './ChartMarker';
import { Sketch, sketch } from './rough';
import { useWidth } from './useWidth';

interface Draws {
    // Draws without the center: `received` have been computed, and the first `shown` are drawn.
    values: Float64Array;
    received: number;
    shown: number;
    // How many draws the run will have, which sets the dot size up front.
    total: number;
    center: number;
    item: { one: string; many: string };
    redrawKey: string;
}

const noDraws: Draws = {
    values: new Float64Array(),
    received: 0,
    shown: 0,
    total: 1,
    center: 0,
    item: { one: '', many: '' },
    redrawKey: '',
};

interface Plot {
    domain: [number, number];
    // Keep the bins and tick positions fixed during playback, grouping tails in the end bins.
    fixedAxis?: boolean;
    ticks?: number[];
    // Group whole steps of a discrete statistic so adjacent bars cover equal numbers of possible values.
    resolution?: number;
    // The normal curve's density at `curve.xs` (absolute units).
    curve?: { xs: Float64Array; density: Float64Array; mean: number; sd: number };
    // Used only to size the bins when the distribution has no normal overlay.
    spread?: number;
    // Bin width and maximum relative frequency for aligned histograms.
    histogram?: { binWidth: number; maxShare: number; guides?: number[] };
    // Compare densities at a common scale, growing the plot to fit higher peaks.
    densityScale?: { binWidth: number; pixelsPerDensity: number };
    height?: number;
    showLatest?: boolean;
    showTooltip?: boolean;
    meanGuide?: boolean;
    bracket?: { from: number; to: number; label: string };
    bands?: {
        lower: number;
        upper: number;
        halfWidthLabel?: string;
        label?: string;
        lowerLabel?: string;
        upperLabel?: string;
        highlightTails?: boolean;
        // For discrete tests, count ties and split boundary bins by the actual observations in each tail.
        tailValues?: Float64Array;
    }[];
    unit: string;
    digits: number;
    // Formats a value with its unit, for units that are not a plain suffix (such as dollars).
    format?: (value: number, places: number) => string;
    description: string;
    // Vertical reference lines, such as a true value or an average.
    markers?: Marker[];
    // Label close reference lines below the axis so their values cannot overlap.
    referenceLines?: { label: string; values: number[]; stroke: string; dash: string }[];
    // Mean and SD of the draws shown, set beside the normal curve's, in a corner panel.
    summary?: { sample: SampleMoments | undefined; curve: Moments };
    // Hide the legend, e.g. when the surrounding text already explains the figure.
    plain?: boolean;
    legendNote?: ReactNode;
}

export interface Marker {
    value: number;
    label: string;
    tone: 'ink' | 'gold';
    dashed?: boolean;
}

const HEIGHT = 300;
// Past this many draws the pile is drawn as solid columns, one rectangle per bin.
const MAX_DOTS = 30_000;
const MARGIN = { top: 28, right: 12, bottom: 34, left: 12 };

// A pile of dots, one per draw, stacked in bins on Canvas. A sketched axis
// and the normal curve are drawn over it in SVG, under a legend that names each mark.
export function DotPile(
    props: Plot & ((Draws & { curveOnly?: false }) | { curveOnly: true; curve: NonNullable<Plot['curve']> }),
) {
    const { domain, curve, unit, digits, description, curveOnly } = props;
    const { values, received, shown, total, center, item, redrawKey } = curveOnly ? noDraws : props;
    const { markers = [], plain = false, summary, fixedAxis = false } = props;
    const [ref, width] = useWidth<HTMLDivElement>();
    const canvas = useRef<HTMLCanvasElement>(null);
    const [hoverBin, setHoverBin] = useState<number>();

    const sd = curve?.sd ?? props.spread ?? (domain[1] - domain[0]) / 6;
    const { height: minHeight = HEIGHT, bands = [], histogram, densityScale, showTooltip = true } = props;
    const brackets = bands.flatMap(({ lower, upper, label, halfWidthLabel }) => {
        const spans = [];
        if (label) spans.push({ from: lower, to: upper, label, half: false });
        if (halfWidthLabel) spans.push({ from: (lower + upper) / 2, to: upper, label: halfWidthLabel, half: true });
        return spans;
    });
    if (props.bracket) brackets.push({ ...props.bracket, half: true });
    const limits = bands.find((band) => band.lowerLabel || band.upperLabel);
    const markerOffset = MARGIN.top * (brackets.length + (limits ? 1 : 0));
    const guide = props.bracket?.to ?? (props.meanGuide ? curve?.mean : undefined);
    const top = Math.max(MARGIN.top, markerOffset + (markers.length ? MARGIN.top : 0));
    const { plotWidth, binWidth, bins, binPx, x } = pileScale(
        domain,
        width,
        total,
        sd,
        fixedAxis || !!densityScale,
        props.resolution,
        densityScale?.binWidth ?? histogram?.binWidth,
    );

    // Extend the pile as chunks arrive. Rebin from scratch if the scale changes.
    const pile = useMemo(() => {
        let counted = 0;
        const counts = new Uint32Array(bins);
        return (n: number) => {
            if (counted > n) {
                counts.fill(0);
                counted = 0;
            }
            for (; counted < n; counted++) {
                const value = values[counted] + center;
                if (densityScale && (value < domain[0] || value > domain[1])) continue;
                const bin = binOf(value, domain, binWidth, fixedAxis ? bins : undefined);
                if (bin >= 0 && bin < bins) counts[bin]++;
            }
            return counts.slice();
        };
    }, [values, center, domain, binWidth, bins, fixedAxis, densityScale]);
    const counts = useMemo(() => pile(shown), [pile, shown]);

    // The y scale holds the tallest pile of the full run, so dots keep their size while they arrive.
    // Only the first `total` draws count, so a step that shows part of a run can size dots for that part.
    const sized = Math.min(received, total);
    const reuseCounts = !!histogram || fixedAxis || sized === shown;
    const sizingCounts = useMemo(() => {
        if (reuseCounts) return undefined;
        return binCounts(values, sized, domain, binWidth, center);
    }, [reuseCounts, values, sized, domain, binWidth, center]);
    const expected = (total * binWidth) / (sd * Math.sqrt(2 * Math.PI));
    const maxCount = Math.max(Math.max(...(sizingCounts ?? counts)) * 1.05, expected * 1.2, 10);

    const densityStep = densityScale ? densityScale.pixelsPerDensity / (binWidth * total) : 0;
    // A hand-drawn population can put almost all its mass in one bin.
    const plotHeight = Math.min(600, Math.ceil(densityStep * maxCount));
    const height = Math.max(minHeight, top + plotHeight + MARGIN.bottom);
    const base = height - MARGIN.bottom;
    const dotStep = densityScale
        ? Math.min(densityStep, (base - top) / maxCount)
        : histogram
          ? (base - top) / (histogram.maxShare * total)
          : Math.min(binPx, (base - top) / Math.max(1, maxCount));
    const radius = histogram || densityScale ? 0 : Math.min(binPx, dotStep) * 0.46;

    const firstBinX = x(domain[0]);
    const binX = (bin: number) => firstBinX + bin * binPx;
    const pileTop = (count: number) => base - dotStep * count;
    const highlighted = bands.find((band) => band.highlightTails);
    const clipId = useId();
    const tailValues = highlighted?.tailValues;
    const tailCounts = useMemo(
        () => tailValues && binCounts(tailValues, tailValues.length, domain, binWidth, center, fixedAxis),
        [tailValues, domain, binWidth, center, fixedAxis],
    );
    const lowerX = highlighted && x(highlighted.lower);
    const upperX = highlighted && x(highlighted.upper);

    const latest = props.showLatest !== false && !histogram && shown > 0 ? values[shown - 1] + center : undefined;
    const latestBin = latest === undefined ? undefined : binOf(latest, domain, binWidth, fixedAxis ? bins : undefined);

    useLayoutEffect(() => {
        const element = canvas.current;
        const context = element?.getContext('2d');
        if (!element || !context) return;

        // WebKit can run the first layout effect before the theme variables resolve.
        let frame: number | undefined;
        const paint = () => {
            const styles = getComputedStyle(document.documentElement);
            const blue = styles.getPropertyValue('--color-series-1').trim();
            const red = styles.getPropertyValue('--color-red').trim();
            if ((!blue || !red) && frame === undefined) {
                frame = requestAnimationFrame(paint);
                return;
            }
            const ratio = window.devicePixelRatio || 1;
            element.width = Math.round(width * ratio);
            element.height = Math.round(height * ratio);
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            context.clearRect(0, 0, width, height);

            context.fillStyle = blue;
            for (let bin = 0; bin < counts.length; bin++) {
                const count = counts[bin];
                if (count === 0) continue;

                if (radius >= 1.2 && shown <= MAX_DOTS) {
                    for (let i = 0; i < count; i++) dot(context, binX(bin), base - dotStep * (i + 0.5), radius);
                } else {
                    // Too many to draw as dots: a thin column of the same height.
                    context.fillRect(binX(bin) - binPx * 0.4, pileTop(count), binPx * 0.8, dotStep * count);
                }
            }

            // Recolor only the painted portions beyond the guides, including partial bars.
            if (tailCounts) {
                context.save();
                context.globalCompositeOperation = 'source-atop';
                context.fillStyle = red;
                tailCounts.forEach((count, bin) => {
                    if (count) context.fillRect(binX(bin) - binPx / 2, pileTop(count), binPx, dotStep * count);
                });
                context.restore();
            } else if (lowerX !== undefined && upperX !== undefined && lowerX < upperX) {
                context.save();
                context.globalCompositeOperation = 'source-atop';
                context.fillStyle = red;
                context.fillRect(0, 0, lowerX, height);
                context.fillRect(upperX, 0, width - upperX, height);
                context.restore();
            }
        };
        paint();
        return () => {
            if (frame !== undefined) cancelAnimationFrame(frame);
        };

        // binX and pileTop depend only on the values listed here.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [counts, width, dotStep, radius, firstBinX, binPx, shown, redrawKey, height, lowerX, upperX, tailCounts]);

    // The normal curve in pile units: expected dots per bin = shown · width · density.
    const densityHeight = curveOnly ? (base - top) * 0.93 * sd * Math.sqrt(2 * Math.PI) : dotStep * shown * binWidth;
    const curvePoints = useMemo(() => {
        const points: [number, number][] = [];
        curve?.xs.forEach((value, i) => {
            // Clamping the tails to the endpoints would draw a vertical line at the edge.
            if (fixedAxis && (value < domain[0] || value > domain[1])) return;
            points.push([x(value), base - densityHeight * curve.density[i]]);
        });
        return points;
        // x depends on width and domain, which are listed.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [curve, densityHeight, binWidth, width, domain, base, fixedAxis]);

    const format = (value: number, places = digits) =>
        props.format
            ? props.format(value, places)
            : unit === '″'
              ? `${value.toFixed(places)}″`
              : `${value.toFixed(places)} ${unit}`;
    // At large sample sizes the guides can be only a pixel apart.
    const narrow = (densityScale || fixedAxis) && curve && x(curve.mean + sd) - x(curve.mean) < 10;
    const placedMarkers = placeMarkers(
        markers.map(({ value, ...marker }) => ({ at: x(value), ...marker })),
        width,
    );
    // A distribution of means can narrow to a fraction of a unit as sample size grows.
    const span = domain[1] - domain[0];
    const extraDigits = span > 0 && span < 1 ? Math.min(8, -Math.floor(Math.log10(span))) : 0;
    const scale = 10 ** extraDigits;
    const scaledTicks = tickValues([domain[0] * scale, domain[1] * scale]);
    const allTicks = densityScale
        ? Array.from({ length: 5 }, (_, i) => domain[0] + (span * i) / 4)
        : scaledTicks.map((tick) => tick / scale);
    const tickDigits =
        extraDigits +
        (scaledTicks.some((tick) => !Number.isInteger(tick * 10))
            ? 2
            : scaledTicks.some((tick) => !Number.isInteger(tick))
              ? 1
              : 0);
    const tickLabel = (value: number) => format(value, tickDigits);
    const ticks = fitTicks(props.ticks ?? allTicks, tickLabel, plotWidth);
    const tickPosition = (tick: number) => {
        const half = (tickLabel(tick).length * TICK_CHAR) / 2;
        return Math.max(half, Math.min(width - half, x(tick)));
    };

    const binLabel = (bin: number) => {
        if (fixedAxis && bin === 0) return `< ${format(domain[0] + binWidth / 2)}`;
        if (fixedAxis && bin === bins - 1) return `≥ ${format(domain[1] - binWidth / 2)}`;
        return format(domain[0] + bin * binWidth);
    };

    const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const bin = Math.round((event.clientX - bounds.left + MARGIN.left - firstBinX) / binPx);
        setHoverBin(bin >= 0 && bin < bins ? bin : undefined);
    };

    return (
        <figure className="flex flex-col gap-3">
            {!curveOnly && !plain && (
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Legend
                        item={item}
                        shown={shown}
                        latest={latest !== undefined}
                        showCurve={!!curve && shown >= 20}
                    />
                    {props.legendNote}
                </div>
            )}
            <div className="relative" ref={ref} style={{ height }}>
                {!curveOnly && (
                    <canvas ref={canvas} style={{ width, height }} className="absolute inset-0" aria-hidden="true" />
                )}
                <svg
                    width={width}
                    height={height}
                    className="absolute inset-0 overflow-visible"
                    role="img"
                    aria-label={[description, ...brackets.map((b) => b.label), limits?.lowerLabel, limits?.upperLabel]
                        .filter(Boolean)
                        .join(', ')}
                >
                    <Sketch
                        drawable={sketch.line(MARGIN.left, base + 3, width - MARGIN.right, base + 3, {
                            strokeWidth: 1.6,
                        })}
                    />
                    {ticks.map((tick) => (
                        <g key={tick}>
                            <Sketch
                                drawable={sketch.line(x(tick), base + 3, x(tick), base + 9, { strokeWidth: 1.2 })}
                            />
                            <text
                                x={tickPosition(tick)}
                                y={base + 25}
                                textAnchor="middle"
                                className="fill-ink-2 font-mono text-[11px]"
                            >
                                {tickLabel(tick)}
                            </text>
                        </g>
                    ))}
                    {histogram?.guides?.map((share) => (
                        <g key={share} transform={`translate(0,${pileTop(share * total)})`}>
                            <text
                                x={MARGIN.left}
                                textAnchor="start"
                                dy="0.35em"
                                className="fill-ink-2 font-mono text-[11px]"
                            >
                                {Math.round(100 * share)}%
                            </text>
                            <line x1={MARGIN.left + 26} x2={width - MARGIN.right} className="stroke-rule" />
                        </g>
                    ))}
                    {curveOnly && lowerX !== undefined && upperX !== undefined && (
                        <>
                            <clipPath id={clipId}>
                                <rect width={lowerX} height={base} />
                                <rect x={upperX} width={width - upperX} height={base} />
                            </clipPath>
                            <path
                                d={'M' + curvePoints.join(' L') + ' V' + base + ' H' + curvePoints[0][0] + ' Z'}
                                clipPath={'url(#' + clipId + ')'}
                                className="fill-red opacity-60"
                            />
                        </>
                    )}
                    {curve && (curveOnly || shown >= 20) && (
                        <Sketch
                            drawable={sketch.curve(
                                curvePoints,
                                narrow
                                    ? { strokeWidth: 1, roughness: 0.05 }
                                    : histogram || densityScale
                                      ? { strokeWidth: 1.8, roughness: 0.2 }
                                      : { strokeWidth: 2.6, roughness: 0.9 },
                            )}
                            stroke="series-2"
                        />
                    )}
                    {bands.map(({ lower, upper, label, lowerLabel, upperLabel }, index) => {
                        const left = x(lower);
                        const right = x(upper);
                        const boundaries =
                            lowerLabel && !upperLabel ? [left] : upperLabel && !lowerLabel ? [right] : [left, right];
                        const start = label ? brackets.findIndex((b) => b.label === label) * MARGIN.top + 20 : top;
                        return (
                            <g key={index} pointerEvents="none">
                                <rect
                                    x={left}
                                    y={top}
                                    width={right - left}
                                    height={base - top}
                                    className={curveOnly && highlighted ? 'fill-none' : 'fill-series-1 opacity-10'}
                                />
                                {boundaries.map((at, i) => (
                                    <line
                                        key={i}
                                        x1={at}
                                        x2={at}
                                        y1={start}
                                        y2={base}
                                        className="stroke-ink"
                                        strokeDasharray={label ? '0.5 4' : '4 4'}
                                        strokeLinecap={label ? 'round' : undefined}
                                        strokeWidth={label && !narrow ? 1.5 : 1}
                                        opacity={narrow ? 0.5 : 1}
                                    />
                                ))}
                            </g>
                        );
                    })}
                    {guide !== undefined && (
                        <line
                            x1={x(guide)}
                            x2={x(guide)}
                            y1={markerOffset}
                            y2={base}
                            className="stroke-ink"
                            strokeDasharray="0.5 4"
                            strokeLinecap="round"
                            strokeWidth={1.5}
                        />
                    )}
                    {brackets.map(({ from, to, label, half }, index) => {
                        const left = x(from);
                        const right = x(to);
                        const y = index * MARGIN.top;
                        const inset = (label.length * LABEL_CHAR) / 2 + 2;
                        const middle = half && brackets.length === 1 && !props.bracket ? left : (left + right) / 2;
                        const labelX = Math.max(inset, Math.min(width - inset, middle));
                        return (
                            <g key={label} pointerEvents="none">
                                <rect
                                    x={labelX - inset}
                                    y={y + 1}
                                    width={2 * inset}
                                    height={16}
                                    className="fill-card"
                                />
                                <text
                                    x={labelX}
                                    y={y + 13}
                                    textAnchor="middle"
                                    className="fill-ink font-mono text-xs font-semibold"
                                >
                                    {label}
                                </text>
                                <path
                                    d={half ? `M${left},${y + 26}v-6H${right}v6` : `M${left},${y + 20}H${right}`}
                                    fill="none"
                                    className={half ? 'stroke-gold' : 'stroke-ink'}
                                    strokeWidth={half ? 2 : 1.5}
                                />
                            </g>
                        );
                    })}
                    {limits && (
                        <g className="fill-ink font-mono text-xs font-semibold [paint-order:stroke] stroke-card stroke-[5px]">
                            {[limits.lowerLabel, limits.upperLabel].map((label, index) => {
                                if (!label) return null;
                                // Reserve half a row for each endpoint, even if the limits coincide.
                                const half = (label.length * LABEL_CHAR) / 2 + 2;
                                const span = limits.lowerLabel && limits.upperLabel ? width / 2 : width;
                                const start = span === width ? 0 : index * span;
                                const at = x(index === 0 ? limits.lower : limits.upper);
                                return (
                                    <text
                                        key={index}
                                        textAnchor="middle"
                                        y={markerOffset - 10}
                                        x={Math.max(start + half, Math.min(start + span - half, at))}
                                    >
                                        {label}
                                    </text>
                                );
                            })}
                        </g>
                    )}
                    <g
                        transform={`translate(0 ${markerOffset})`}
                        className={
                            markerOffset
                                ? '[&_text]:stroke-card [&_text]:[paint-order:stroke] [&_text]:[stroke-width:5px]'
                                : undefined
                        }
                    >
                        {placedMarkers.map((marker) => (
                            <ChartMarker key={marker.tone} {...marker} base={base - markerOffset} />
                        ))}
                    </g>
                    {props.referenceLines?.map(({ label, values, stroke, dash }) => (
                        <g key={label} className={stroke} strokeDasharray={dash} strokeWidth={2}>
                            {values.map((value) => (
                                <line key={value} x1={x(value)} x2={x(value)} y1={top} y2={base} />
                            ))}
                        </g>
                    ))}
                    {/* Keep the latest dot above any reference line at the same value. */}
                    {latestBin !== undefined && latestBin >= 0 && latestBin < counts.length && (
                        <circle
                            cx={binX(latestBin)}
                            cy={base - dotStep * (counts[latestBin] - 0.5)}
                            r={Math.max(radius, 3.5)}
                            className="fill-series-2 stroke-ink"
                            strokeWidth={1.5}
                        />
                    )}
                    {!curveOnly && showTooltip && (
                        <rect
                            x={MARGIN.left}
                            y={top}
                            width={Math.max(0, plotWidth)}
                            height={base - top}
                            fill="transparent"
                            onPointerMove={onPointerMove}
                            onPointerLeave={() => setHoverBin(undefined)}
                        />
                    )}
                </svg>
                {summary && <SummaryPanel summary={summary} format={format} count={shown} item={item} />}
                {!curveOnly && showTooltip && hoverBin !== undefined && hoverBin < bins && (
                    <div
                        className="pointer-events-none absolute top-0 rounded-lg border-2 border-ink bg-card px-2 py-1 font-mono text-xs text-ink"
                        style={
                            binX(hoverBin) > width / 2
                                ? { right: width - binX(hoverBin) + 8 }
                                : { left: binX(hoverBin) + 8 }
                        }
                    >
                        {binLabel(hoverBin)}: {counts[hoverBin].toLocaleString()}{' '}
                        {counts[hoverBin] === 1 ? item.one : item.many}
                    </div>
                )}
            </div>
            {props.referenceLines && (
                <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
                    {props.referenceLines.map(({ label, values, stroke, dash }) => (
                        <span key={label} className="flex items-center gap-1.5">
                            <svg width="16" height="6" aria-hidden="true" className="shrink-0">
                                <line
                                    x1={0}
                                    x2={16}
                                    y1={3}
                                    y2={3}
                                    className={stroke}
                                    strokeDasharray={dash}
                                    strokeWidth={2}
                                />
                            </svg>
                            {label}
                            <strong className="font-mono">{values.map((v) => format(v, 3)).join(', ')}</strong>
                        </span>
                    ))}
                </div>
            )}
            {fixedAxis && (
                <figcaption className="text-center text-xs text-ink-3">
                    The end bins include estimates beyond the axis limits.
                </figcaption>
            )}
        </figure>
    );
}

// Names each mark by its own glyph, in a row above the chart: the dots, the
// normal curve once it is drawn, and the highlighted latest draw.
function Legend({
    item,
    shown,
    latest,
    showCurve,
}: {
    showCurve: boolean;
    item: { one: string; many: string };
    shown: number;
    latest: boolean;
}) {
    return (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-ink-2" aria-label="Legend">
            <li className="flex items-center gap-1.5">
                <span className="inline-block size-2 rounded-full bg-series-1" aria-hidden="true" />
                {shown > MAX_DOTS ? `stacked ${item.many}` : item.one}
            </li>
            {showCurve && (
                <li className="flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-4 rounded-full bg-series-2" aria-hidden="true" />
                    normal curve
                </li>
            )}
            {latest && (
                <li className="flex items-center gap-1.5">
                    <span
                        className="inline-block size-2.5 rounded-full border-[1.5px] border-ink bg-series-2"
                        aria-hidden="true"
                    />
                    latest
                </li>
            )}
        </ul>
    );
}

interface SummaryProps {
    summary: { sample: SampleMoments | undefined; curve: Moments };
    format: (value: number, places?: number) => string;
    count: number;
    item: { one: string; many: string };
}

// A small table in the corner: the draws' mean and SD next to the values expected in theory,
// which are also the normal curve's.
function SummaryPanel({ summary, format, count, item }: SummaryProps) {
    const signed = (value: number) => (value < 0 ? '−' : '') + format(Math.abs(value), 3);
    const rows: [string, (m: SampleMoments) => string][] = [
        ['mean', (m) => signed(m.mean)],
        ['SD', (m) => (m.sd === undefined ? '–' : format(m.sd, 3))],
    ];

    return (
        <table className="absolute top-0 right-0 rounded-xl border-2 border-ink bg-card font-mono text-[11px] text-ink-2 tabular-nums shadow-[2px_2px_0_var(--color-ink)]">
            <caption className="sr-only">
                Mean and standard deviation of the {item.many} shown compared with the values expected in theory
            </caption>
            <thead>
                <tr>
                    <th scope="col" className="px-2 pt-1.5" />
                    <th scope="col" className="px-2 pt-1.5 text-right font-normal text-series-1">
                        {count.toLocaleString()} {count === 1 ? item.one : item.many}
                    </th>
                    <th scope="col" className="px-2 pt-1.5 text-right font-normal text-series-2">
                        expected
                    </th>
                </tr>
            </thead>
            <tbody>
                {rows.map(([label, show]) => (
                    <tr key={label}>
                        <th scope="row" className="px-2 pb-1 text-left font-normal">
                            {label}
                        </th>
                        <td className="px-2 pb-1 text-right text-ink">{summary.sample ? show(summary.sample) : '–'}</td>
                        <td className="px-2 pb-1 text-right text-ink">{show(summary.curve)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

// The pile's horizontal layout for a chart `width` pixels wide. A figure drawn
// above or below the pile uses the same `x` to line up with it.
export function pileScale(
    domain: [number, number],
    width: number,
    total: number,
    sd: number,
    fixedAxis = false,
    resolution?: number,
    forcedWidth?: number,
) {
    const plotWidth = width - MARGIN.left - MARGIN.right;
    const span = domain[1] - domain[0];
    // Roughly 10 px per column even when the sample count jumps by thousands.
    const targetWidth = fixedAxis
        ? resolution
            ? Math.max(span / Math.max(1, plotWidth), sd / 6)
            : span / Math.max(1, Math.round(plotWidth / 10) - 1)
        : fitBinWidth(span, plotWidth, HEIGHT - MARGIN.bottom - MARGIN.top, total, sd);
    const binWidth =
        forcedWidth ?? (resolution ? resolution * Math.max(1, Math.round(targetWidth / resolution)) : targetWidth);
    const bins = binCount(domain, binWidth);
    // With explicit bin widths, anchor the axis independently of the bin count.
    const anchored = fixedAxis && (forcedWidth !== undefined || resolution !== undefined);
    const binPx = anchored ? (plotWidth * binWidth) / span : plotWidth / bins;
    // Bin b is centered on domain[0] + b·width.
    const x = (value: number) => {
        const position = fixedAxis ? Math.max(domain[0], Math.min(domain[1], value)) : value;
        if (anchored) return MARGIN.left + ((position - domain[0]) * plotWidth) / span;
        return MARGIN.left + ((position - domain[0]) / binWidth + 0.5) * binPx;
    };

    return { plotWidth, binWidth, bins, binPx, x };
}

// Picks a bin width so dots in neighboring bins roughly touch: wide bins with
// tiny dots look like thin columns, and narrow bins make ragged piles.
function fitBinWidth(span: number, plotWidth: number, plotHeight: number, total: number, sd: number): number {
    const peakShare = 1 / (sd * Math.sqrt(2 * Math.PI) * 1.15);
    const ideal = Math.sqrt((plotWidth * total * span * peakShare) / plotHeight);
    const bins = Math.min(Math.max(ideal, 10), plotWidth / 3);

    return niceStep(span / bins);
}

// The 1, 2, 2.5, or 5 × 10ⁿ step closest to `raw` on a log scale.
function niceStep(raw: number): number {
    const power = 10 ** Math.floor(Math.log10(raw));
    const candidates = [1, 2, 2.5, 5, 10].map((m) => m * power);

    return candidates.reduce((best, c) => (Math.abs(Math.log(c / raw)) < Math.abs(Math.log(best / raw)) ? c : best));
}

function dot(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
}

// For spans past 400 (dollars, say): the smallest 1, 2, or 5 × 10ⁿ step that gives at most 8 ticks.
function wideStep(span: number): number {
    for (let power = 100; ; power *= 10) {
        const step = [1, 2, 5].map((m) => m * power).find((candidate) => span / candidate <= 8);
        if (step) return step;
    }
}

// Drops every other tick until the labels fit side by side.
export function fitTicks(ticks: number[], label: (tick: number) => string, plotWidth: number): number[] {
    const widest = Math.max(...ticks.map((tick) => label(tick).length)) * TICK_CHAR + 10;
    let fitted = ticks;
    while (fitted.length > 2 && fitted.length * widest > plotWidth) {
        // Keep the zero tick at the boundary between possible distances and the normal curve's negative tail.
        const start = fitted.length > 3 && fitted.indexOf(0) % 2 === 1 ? 1 : 0;
        fitted = fitted.filter((_, i) => i % 2 === start);
    }

    return fitted;
}

// The width of one character of an 11px monospace tick label.
const TICK_CHAR = 6.7;

export function tickValues([lo, hi]: [number, number]): number[] {
    const span = hi - lo;
    const step = [0.25, 0.5, 1, 2, 5, 10, 20, 50].find((candidate) => span / candidate <= 8) ?? wideStep(span);
    const ticks = [];
    for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Math.round(t / step) * step);

    return ticks;
}
