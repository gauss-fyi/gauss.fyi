import { massGrid, type DiscreteModel } from '@/lib/discreteDistribution';
import { People } from './ExampleIllustration';
import { CatTrail } from './CatTrail';
import { Critter } from './Critters';
import { Sketch, sketch } from './rough';

// Hand-drawn pictures for topic cards, one per topic, each showing the page's
// central idea. Every shape is fixed, so a picture is the same on every load.
// An unknown topic gets the pile of dots under a normal curve.
export function ConceptIllustration({ slug }: { slug?: string }) {
    const Picture = PICTURES[slug ?? ''] ?? Bell;

    return (
        <svg viewBox="0 0 220 120" className="h-32 w-full" aria-hidden="true">
            <Picture />
        </svg>
    );
}

const BASE = 112;
const normal = (z: number) => Math.exp((-z * z) / 2);
const axis = (seed: number) => (
    <Sketch drawable={sketch.line(6, BASE + 1, 214, BASE + 1, { strokeWidth: 1.6, seed })} />
);
const dot = (x: number, y: number, size: number, tone: string, seed: number) => (
    <Sketch
        key={`${x}-${y}`}
        drawable={sketch.circle(x, y, size, { fill: tone, fillStyle: 'solid', strokeWidth: 0.8, roughness: 0.6, seed })}
        stroke={tone}
        fill={tone}
    />
);

function SeatedCat({ x, y, size, tilt, coat }: { x: number; y: number; size: number; tilt: number; coat: string }) {
    return (
        <g transform={`translate(${x} ${y}) scale(${size})`} className="stroke-ink" strokeWidth={2}>
            {tilt !== 0 && (
                <g transform={tilt < 0 ? 'scale(-1 1)' : undefined}>
                    <path d="M12 -6 C39 -2 27 -30 38 -28" fill="none" strokeWidth={7} />
                    <path
                        d="M12 -6 C39 -2 27 -30 38 -28"
                        className={
                            coat === 'fill-gold' ? 'stroke-gold' : tilt < 0 ? 'stroke-series-2' : 'stroke-series-1'
                        }
                        fill="none"
                        strokeWidth={3.5}
                    />
                </g>
            )}
            <path className={coat} d="M-11 -31 Q-22 -18 -15 -3 Q-12 1 0 0 Q16 1 16 -7 Q19 -20 10 -31Z" />
            <path fill="none" strokeWidth={1.5} d="M-7 -15 L-6 -5 Q-10 -4 -9 -1 M0 -12 V-1 M7 -15 L6 -5 Q10 -4 9 -1" />
            <g transform={`translate(0 -39) rotate(${tilt})`}>
                <path
                    className={coat}
                    d="M-16 -4 Q-17 -11 -15 -21 L-6 -13 Q0 -15 7 -13 L16 -21 Q17 -13 16 -4 C21 19 -21 19 -16 -4Z"
                />
                <path
                    fill="none"
                    strokeWidth={1.5}
                    d="M-10 3 L-21 1 M-10 6 L-21 8 M10 3 L21 1 M10 6 L21 8 M-2 2 L0 3.5 L2 2"
                />
                {tilt === 0 ? (
                    <path fill="none" d="M-10 -2 Q-7 3 -4 -2 M4 -2 Q7 3 10 -2 M-5 -12 L-4 -9 M0 -13 V-8 M5 -12 L4 -9" />
                ) : (
                    <path d="M-7 -3 V-1 M7 -3 V-1" strokeWidth={3} />
                )}
            </g>
        </g>
    );
}

function ConfidenceIntervals() {
    const cats = [
        { x: 61, size: 0.83, tilt: -7, coat: 'fill-series-2' },
        { x: 110, size: 1.2, tilt: 0, coat: 'fill-gold' },
        { x: 159, size: 0.94, tilt: 6, coat: 'fill-series-1' },
    ];
    const bar = { strokeWidth: 3, roughness: 0.65 };
    return (
        <g strokeLinecap="round" strokeLinejoin="round">
            {cats.map(({ x, size, tilt, coat }) => (
                <SeatedCat key={x} x={x} y={85} size={size} tilt={tilt} coat={coat} />
            ))}
            <Sketch drawable={sketch.line(18, 93, 202, 93, { ...bar, seed: 751 })} stroke="series-1" />
            {[18, 202].map((x) => (
                <Sketch key={x} drawable={sketch.line(x, 73, x, 113, { ...bar, seed: 752 })} stroke="series-1" />
            ))}
        </g>
    );
}

function StudentT() {
    const path = (height: (x: number) => number) =>
        Array.from({ length: 61 }, (_, i): [number, number] => [8 + 3.4 * i, BASE - 98 * height((i - 30) / 8)]);
    return (
        <>
            <Sketch
                drawable={sketch.curve(
                    path((x) => Math.sqrt(2 / Math.PI) / (1 + x * x)),
                    { strokeWidth: 2.7, seed: 106 },
                )}
                stroke="series-2"
            />
            <Sketch
                drawable={sketch.curve(path(normal), { strokeWidth: 2.3, seed: 107, disableMultiStroke: true })}
                dashed
                stroke="series-1"
            />
            {axis(105)}
        </>
    );
}

function SamplingError() {
    // The tabby peers over the same simulated t histogram as in the walkthrough.
    const height = (x: number) => 59 * (1 + ((x - 110) / 34) ** 2 / 4) ** -2.5;
    const curve = Array.from({ length: 51 }, (_, i): [number, number] => {
        const x = 10 + i * 4;
        return [x, BASE - height(x)];
    });
    return (
        <g strokeLinecap="round" strokeLinejoin="round">
            <g className="fill-gold stroke-ink" strokeWidth={2.4}>
                <path d="M77 48 Q73 30 78 6 Q80 3 96 19 Q109 15 124 19 Q142 2 143 7 Q147 28 143 46 Q143 68 110 70 Q76 69 77 48Z" />
                <path d="M82 26 L82 14 L91 22 M130 22 L139 14 L139 26" className="fill-series-2" strokeWidth={1.4} />
                <path d="M101 19 L103 24 M110 18 V26 M119 19 L117 24" strokeWidth={3} />
                <path d="M94 34 V37 M126 34 V37" strokeWidth={4.5} />
                <path d="M107 40 Q110 38 113 40 L110 43Z" className="fill-ink" />
                <path
                    d="M104 45 Q107 48 110 43 Q113 48 116 45 M86 42 L66 39 M87 47 L68 50 M134 42 L154 39 M133 47 L152 50"
                    fill="none"
                    strokeWidth={1.8}
                />
            </g>
            <path d="M75 70 Q110 37 145 70 V95 H75Z" className="fill-paper-2" />
            {Array.from({ length: 25 }, (_, i) => {
                const x = 14 + i * 8;
                const h = height(x) * (0.96 + 0.04 * Math.sin(5 * i));
                return (
                    <rect
                        key={x}
                        x={x - 3.3}
                        y={BASE - h}
                        width={6.6}
                        height={h}
                        rx={0.9}
                        className={Math.abs(x - 110) > 64 ? 'fill-series-2' : 'fill-series-1'}
                    />
                );
            })}
            <Sketch drawable={sketch.curve(curve, { strokeWidth: 2, roughness: 0.65, seed: 843 })} />
            {[-1, 1].map((side) => (
                <g
                    key={side}
                    transform={`translate(${110 + side * 26} 65) rotate(${side * 24})`}
                    className="stroke-ink"
                >
                    <path d="M-9 0 C-9 -12 9 -12 9 0 V4 C9 14 -9 14 -9 4Z" className="fill-gold" strokeWidth={2.3} />
                    <path d="M-3 5 V10 M3 5 V10" strokeWidth={1.5} />
                </g>
            ))}
            {axis(844)}
        </g>
    );
}

function WhyT() {
    const means = [73, 48, 84, 60, 52, 33, 68, 58, 40, 94, 56, 70];
    return (
        <>
            <Sketch
                drawable={sketch.line(4, 60, 216, 60, { seed: 108, strokeWidth: 2, disableMultiStroke: true })}
                stroke="gold"
                dashed
            />
            {means.map((mean, i) => {
                const x = 11 + i * 18;
                const half = 18 + ((i * 7) % 16);
                const color = Math.abs(mean - 60) > half ? 'series-2' : 'series-1';
                return (
                    <g key={i}>
                        <Sketch
                            drawable={sketch.line(x, mean - half, x, mean + half, { seed: i + 130, strokeWidth: 2 })}
                            stroke={color}
                        />
                        {dot(x, mean, 7, color, i + 150)}
                    </g>
                );
            })}
        </>
    );
}

const bellCurve = Array.from({ length: 51 }, (_, i): [number, number] => [
    10 + 4 * i,
    BASE - 96 * normal((i - 25) / 8),
]);

function PValues() {
    const tails = [bellCurve.slice(0, 16).reverse(), bellCurve.slice(35)];
    return (
        <g strokeLinecap="round" strokeLinejoin="round">
            {tails.map((tail, i) => {
                const [x, y] = tail[0];
                const side = i === 0 ? -1 : 1;
                const points: [number, number][] = [[x, BASE], ...tail];
                return (
                    <g key={x}>
                        <polygon points={points.join(' ')} className="fill-red/20" />
                        <Sketch
                            drawable={sketch.polygon(points, { fill: 'red', hachureGap: 4, seed: 761 + i })}
                            fill="red"
                            stroke="red"
                        />
                        <Sketch drawable={sketch.line(x, y, x, BASE, { strokeWidth: 2, seed: 763 })} stroke="red" />
                        <SeatedCat x={x + side * 16} y={y - 3} size={0.83} tilt={side * 7} coat="fill-gold" />
                    </g>
                );
            })}
            <Sketch drawable={sketch.curve(bellCurve, { strokeWidth: 2.7, seed: 12 })} stroke="series-1" />
            {axis(7)}
        </g>
    );
}

function NormalCurve({ showArea = false }: { showArea?: boolean } = {}) {
    const curve = bellCurve;
    if (showArea) {
        const center = curve.slice(17, 34);
        return (
            <>
                <Sketch
                    drawable={sketch.polygon([[center[0][0], BASE], ...center, [center[16][0], BASE]], {
                        fill: 'series-1',
                        hachureGap: 5,
                        seed: 21,
                    })}
                    fill="series-1"
                    stroke="series-1"
                />
                <Sketch drawable={sketch.curve(curve, { strokeWidth: 2.7, seed: 12 })} stroke="series-1" />
                {[center[0], center[16]].map(([x, y]) => (
                    <g key={x}>
                        <Sketch drawable={sketch.line(x, y, x, BASE, { strokeWidth: 2, seed: 31 })} stroke="series-2" />
                        {dot(x, y, 9, 'series-2', 4)}
                    </g>
                ))}
                {axis(7)}
            </>
        );
    }
    const [x, y] = curve[32];
    return (
        <>
            <Sketch drawable={sketch.curve(curve, { strokeWidth: 2.7, seed: 12 })} stroke="series-1" />
            <Sketch drawable={sketch.line(10, y, x, y, { seed: 8 })} stroke="ink-3" dashed />
            <Sketch drawable={sketch.line(x, y, x, BASE, { strokeWidth: 2.6, seed: 2 })} stroke="series-2" />
            {dot(x, y, 9, 'series-2', 4)}
            {axis(7)}
        </>
    );
}

function NormalInNature() {
    const curve = Array.from({ length: 51 }, (_, i): [number, number] => {
        const x = 10 + 4 * i;
        return [x, 109 - 51 * normal((x - 110) / 31)];
    });
    const sightings = [
        [85, 22],
        [94, 37],
        [101, 10],
        [118, 32],
        [134, 17],
    ];

    return (
        <g strokeLinecap="round" strokeLinejoin="round">
            <g transform="translate(-28 23) scale(0.74)">
                <People />
            </g>
            <path
                className="fill-gold stroke-ink"
                strokeWidth={1.65}
                d="M110 8 L115 19 L128 20 L118 29 L121 42 L110 35 L98 42 L101 29 L91 20 L105 19Z"
            />
            {sightings.map(([x, y]) => (
                <path
                    key={x}
                    transform={`translate(${x} ${y})`}
                    className="stroke-red"
                    strokeWidth={2}
                    d="M-3 -3 L3 3 M-3 3 L3 -3"
                />
            ))}
            <g transform="translate(153 30)">
                <path
                    className="fill-water stroke-ink"
                    strokeWidth={1.6}
                    d="M0 6 Q12 9 26 6 T56 6 L55 46 Q30 47 1 46Z"
                />
                <path
                    className="stroke-series-1 fill-none"
                    strokeWidth={1.8}
                    d="M9 34 l6 -4 -2 -7 8 4 -2 7 10 -2 -5 -10 7 -5 3 6 -5 4 8 6 5 -4 -4 -7 9 -6"
                />
                <circle cx="9" cy="34" r="2.6" className="fill-series-1" />
                <circle cx="47" cy="16" r="4.3" className="fill-series-1 stroke-ink" strokeWidth={1.2} />
            </g>
            {Array.from({ length: 21 }, (_, i) => {
                const x = 110 + (i - 10) * 9;
                const count = Math.round(6 * normal((x - 110) / 31));
                return Array.from({ length: count }, (_, j) => (
                    <circle key={`${i}-${j}`} cx={x} cy={108 - 8 * j} r={3.4} className="fill-series-1" />
                ));
            })}
            <Sketch drawable={sketch.curve(curve, { strokeWidth: 2.2, roughness: 0.65, seed: 7 })} stroke="series-2" />
            {axis(3)}
        </g>
    );
}

// A pile of dots under a normal curve.
function Bell() {
    const columns = 23;
    const step = 8.4;
    const left = 18;
    const size = 7;
    const heights = Array.from({ length: columns }, (_, i) => Math.round(11 * normal((i - (columns - 1) / 2) / 3.6)));
    const curve = Array.from({ length: 49 }, (_, i) => {
        const x = left - 6 + (i * (step * (columns - 1) + 12)) / 48;
        const z = (x - left - (step * (columns - 1)) / 2) / (3.6 * step);
        return [x, BASE - 4 - 11 * (size + 0.4) * normal(z)] as [number, number];
    });

    return (
        <>
            {heights.flatMap((count, i) =>
                Array.from({ length: count }, (_, j) =>
                    dot(left + i * step, BASE - 4 - j * (size + 0.4), size - 1.2, 'series-1', i * 31 + j + 1),
                ),
            )}
            <Sketch drawable={sketch.curve(curve, { strokeWidth: 2.2, roughness: 0.7, seed: 7 })} stroke="series-2" />
            {axis(3)}
        </>
    );
}

// Sampling distributions: a skewed population on the left, and a narrow pile
// of sample means on the right.
function CatSampling() {
    return (
        <>
            <g transform="translate(45 -4) scale(0.6)">
                <CatTrail />
            </g>
            <g transform="translate(0 23) scale(1 0.8)">
                <Sampling />
            </g>
        </>
    );
}

function Sampling() {
    const bars = [34, 52, 44, 30, 20, 13, 9, 6, 4, 3];
    const means = [1, 3, 6, 8, 6, 3, 1];

    return (
        <>
            {bars.map((height, i) => (
                <Sketch
                    key={i}
                    drawable={sketch.rectangle(12 + i * 9, BASE - height, 9, height, {
                        fill: 'series-1',
                        fillStyle: 'hachure',
                        hachureGap: 3,
                        strokeWidth: 1.2,
                        seed: 40 + i,
                    })}
                    stroke="series-1"
                    fill="series-1"
                />
            ))}
            <Sketch
                drawable={sketch.curve(
                    [
                        [110, 62],
                        [124, 56],
                        [136, 62],
                    ],
                    { strokeWidth: 1.8, roughness: 0.8, seed: 5 },
                )}
                stroke="ink-3"
            />
            <Sketch drawable={sketch.line(134, 58, 138, 63, { strokeWidth: 1.8, seed: 6 })} stroke="ink-3" />
            {means.flatMap((count, i) =>
                Array.from({ length: count }, (_, j) =>
                    dot(160 + i * 7.5, BASE - 4 - j * 7.4, 5.8, 'series-1', 70 + i * 9 + j),
                ),
            )}
            <Sketch
                drawable={sketch.curve(
                    Array.from({ length: 25 }, (_, i) => {
                        const x = 150 + (i * 65) / 24;
                        return [x, BASE - 4 - 60 * normal((x - 182.5) / 9.5)] as [number, number];
                    }),
                    { strokeWidth: 2, roughness: 0.7, seed: 8 },
                )}
                stroke="series-2"
            />
            {axis(9)}
        </>
    );
}

// Linear regression: a cloud of points, the line through their means, and a
// normal curve drawn sideways at one value.
function Regression() {
    const points: [number, number][] = [
        [24, 92],
        [32, 84],
        [38, 95],
        [46, 78],
        [52, 86],
        [60, 74],
        [66, 82],
        [72, 66],
        [80, 76],
        [86, 62],
        [92, 70],
        [100, 58],
        [106, 66],
        [112, 52],
        [120, 60],
        [128, 47],
        [134, 55],
        [142, 42],
        [150, 50],
        [156, 38],
        [164, 45],
        [172, 32],
        [180, 40],
        [188, 28],
        [196, 34],
    ];
    const line = (x: number) => 98 - 0.37 * (x - 20);
    const sliceX = 120;
    const mean = line(sliceX);

    return (
        <>
            {points.map(([x, y], i) => dot(x, y, 5, 'series-1', 100 + i))}
            <Sketch drawable={sketch.line(16, line(16), 204, line(204), { strokeWidth: 2, seed: 11 })} />
            <Sketch
                drawable={sketch.curve(
                    Array.from({ length: 21 }, (_, i) => {
                        const y = mean - 24 + (i * 48) / 20;
                        return [sliceX + 24 * normal((y - mean) / 8), y] as [number, number];
                    }),
                    { strokeWidth: 2, roughness: 0.6, seed: 12 },
                )}
                stroke="red"
            />
            <Sketch
                drawable={sketch.line(sliceX, mean - 26, sliceX, mean + 26, { strokeWidth: 1.4, seed: 13 })}
                stroke="red"
            />
            {axis(14)}
        </>
    );
}

// Interaction effects: two groups whose lines have different slopes.
function Interaction() {
    const blue: [number, number][] = [
        [24, 70],
        [46, 66],
        [70, 64],
        [96, 60],
        [122, 58],
        [150, 54],
        [178, 52],
        [200, 49],
    ];
    const orange: [number, number][] = [
        [24, 96],
        [46, 90],
        [70, 80],
        [96, 74],
        [122, 64],
        [150, 54],
        [178, 44],
        [200, 36],
    ];

    return (
        <>
            {blue.map(([x, y], i) => dot(x, y + (i % 2 ? 5 : -5), 5, 'series-1', 140 + i))}
            {orange.map(([x, y], i) => dot(x, y + (i % 2 ? -5 : 5), 5, 'series-2', 160 + i))}
            <Sketch drawable={sketch.line(16, 71, 206, 48, { strokeWidth: 2, seed: 15 })} stroke="series-1" />
            <Sketch drawable={sketch.line(16, 98, 206, 34, { strokeWidth: 2, seed: 16 })} stroke="series-2" />
            {axis(17)}
        </>
    );
}

// Odds-ratio collapsibility: two subgroup curves and their average, which is flatter.
function Collapsibility() {
    const logistic = (x: number, shift: number) => 1 / (1 + Math.exp(-(x - shift) / 14));
    const y = (p: number) => BASE - 6 - p * 88;
    const curve = (fn: (x: number) => number) =>
        Array.from({ length: 41 }, (_, i) => {
            const x = 14 + (i * 192) / 40;
            return [x, y(fn(x))] as [number, number];
        });

    return (
        <>
            <Sketch
                drawable={sketch.curve(
                    curve((x) => logistic(x, 70)),
                    { strokeWidth: 2, roughness: 0.6, seed: 21 },
                )}
                stroke="series-3"
            />
            <Sketch
                drawable={sketch.curve(
                    curve((x) => logistic(x, 150)),
                    { strokeWidth: 2, roughness: 0.6, seed: 22 },
                )}
                stroke="series-3"
            />
            <Sketch
                drawable={sketch.curve(
                    curve((x) => (logistic(x, 70) + logistic(x, 150)) / 2),
                    {
                        strokeWidth: 2.4,
                        roughness: 0.6,
                        seed: 23,
                    },
                )}
                stroke="gold"
                dashed
            />
            {axis(24)}
        </>
    );
}

// Marginalization: a table of shares, summed down each column into a margin row.
function Marginalization() {
    const left = 46;
    const top = 10;
    const cell = 32;
    const shares = [
        [0.9, 0.5, 0.2],
        [0.6, 0.35, 0.15],
        [0.3, 0.2, 0.1],
    ];

    return (
        <>
            {shares.flatMap((row, r) =>
                row.map((share, c) => (
                    <Sketch
                        key={`${r}-${c}`}
                        drawable={sketch.rectangle(left + c * cell, top + r * (cell - 8), cell - 4, cell - 12, {
                            fill: 'series-1',
                            fillStyle: share > 0.5 ? 'solid' : 'hachure',
                            hachureGap: 6 - share * 4,
                            strokeWidth: 1.2,
                            seed: 30 + r * 3 + c,
                        })}
                        stroke="series-1"
                        fill="series-1"
                    />
                )),
            )}
            <Sketch drawable={sketch.line(left - 6, 88, left + 3 * cell + 2, 88, { strokeWidth: 2, seed: 40 })} />
            {[0, 1, 2].map((c) => (
                <Sketch
                    key={c}
                    drawable={sketch.rectangle(left + c * cell, 93, cell - 4, 16, {
                        fill: 'gold',
                        fillStyle: 'solid',
                        strokeWidth: 1.4,
                        seed: 41 + c,
                    })}
                    stroke="ink"
                    fill="gold"
                />
            ))}
            <Sketch
                drawable={sketch.curve(
                    [
                        [160, 28],
                        [178, 58],
                        [162, 96],
                    ],
                    { strokeWidth: 1.8, roughness: 0.8, seed: 45 },
                )}
                stroke="ink-3"
            />
            <Sketch drawable={sketch.line(162, 96, 170, 92, { strokeWidth: 1.8, seed: 46 })} stroke="ink-3" />
            <Sketch drawable={sketch.line(162, 96, 166, 87, { strokeWidth: 1.8, seed: 47 })} stroke="ink-3" />
        </>
    );
}

// Bayes' rule: a grid of people split by the prior. Filled figures fit the evidence.
function Bayes() {
    const columns = 21;
    const rows = 6;

    return (
        <>
            {Array.from({ length: columns }, (_, c) =>
                Array.from({ length: rows }, (_, r) => {
                    const librarian = c === 0;
                    const fits = librarian ? r >= 3 : r === rows - 1 && c % 2 === 0;
                    const tone = librarian ? 'series-1' : 'series-2';
                    const x = 16 + c * 9.4 + (librarian ? 0 : 6);
                    const y = 22 + r * 14;
                    return (
                        <Sketch
                            key={`${c}-${r}`}
                            drawable={sketch.circle(x, y, 6.5, {
                                fill: fits ? tone : undefined,
                                fillStyle: 'solid',
                                strokeWidth: 1,
                                roughness: 0.5,
                                seed: 60 + c * rows + r,
                            })}
                            stroke={tone}
                            fill={tone}
                        />
                    );
                }),
            )}
            <Sketch drawable={sketch.line(24, 10, 24, 104, { strokeWidth: 2, seed: 61 })} />
            {axis(62)}
        </>
    );
}

// Logit: an S-shaped probability curve bounded by 0 and 1, with the midpoint marked.
function Logit() {
    const curve = Array.from({ length: 33 }, (_, i) => {
        const u = i / 32;
        const x = 22 + u * 196;
        const eta = -5 + u * 10;
        const p = 1 / (1 + Math.exp(-eta));
        return [x, 96 - p * 74] as [number, number];
    });

    return (
        <>
            <Sketch
                drawable={sketch.line(22, 22, 218, 22, { strokeWidth: 1.2, strokeLineDash: [4, 4], seed: 70 })}
                stroke="ink-3"
            />
            <Sketch
                drawable={sketch.line(22, 59, 218, 59, { strokeWidth: 1.1, strokeLineDash: [3, 5], seed: 71 })}
                stroke="ink-3"
            />
            <Sketch drawable={sketch.curve(curve, { strokeWidth: 2.6, roughness: 0.7, seed: 72 })} stroke="series-1" />
            <Sketch
                drawable={sketch.circle(120, 59, 9, {
                    fill: 'fill',
                    fillStyle: 'solid',
                    strokeWidth: 1.6,
                    roughness: 0.5,
                    seed: 73,
                })}
                stroke="series-2"
                fill="series-2"
            />
            {axis(74)}
        </>
    );
}

// Standard deviation: a row of critters, their center, and a band one
// standard deviation either side of it.
function Spread() {
    const critters = [
        [40, 'cats'],
        [78, 'people'],
        [112, 'lobsters'],
        [146, 'snails'],
        [184, 'cacti'],
    ] as const;

    return (
        <>
            <Sketch
                drawable={sketch.rectangle(70, 30, 84, 82, {
                    fill: 'fill',
                    fillStyle: 'hachure',
                    hachureGap: 6,
                    strokeWidth: 0.1,
                    roughness: 0.6,
                    seed: 80,
                })}
                stroke="series-1"
                fill="series-1"
            />
            <Sketch
                drawable={sketch.line(112, 18, 112, BASE, { strokeWidth: 1.8, seed: 81, disableMultiStroke: true })}
                stroke="series-2"
                dashed
            />
            <Sketch drawable={sketch.line(72, 22, 152, 22, { strokeWidth: 1.4, seed: 82 })} stroke="series-1" />
            <Sketch
                drawable={sketch.path(
                    [
                        [78, 17],
                        [72, 22],
                        [78, 27],
                    ],
                    { strokeWidth: 1.4, seed: 83 },
                )}
                stroke="series-1"
            />
            <Sketch
                drawable={sketch.path(
                    [
                        [146, 17],
                        [152, 22],
                        [146, 27],
                    ],
                    { strokeWidth: 1.4, seed: 84 },
                )}
                stroke="series-1"
            />
            {critters.map(([x, id]) => (
                <g key={id} transform={`translate(${x} ${BASE - 1}) scale(1.25)`}>
                    <Critter id={id} />
                </g>
            ))}
            {axis(85)}
        </>
    );
}

// A cat's face is the marker for each observation. Keep the ears and eyes
// legible at the card's native size, where each point is only 16 pixels wide.
function CatPoint({ x, y, positive }: { x: number; y: number; positive: boolean }) {
    return (
        <g transform={`translate(${x} ${y})`} className="stroke-ink" strokeWidth={1.35}>
            <path
                className={positive ? 'fill-series-1' : 'fill-series-2'}
                d="M-7 -1 Q-8 -5 -7 -9 L-3 -5 Q0 -6 3 -5 L7 -9 Q8 -5 7 -1 C10 10 -10 10 -7 -1Z"
            />
            <path d="M-5 -1 Q-3.5 2 -2 -1 M2 -1 Q3.5 2 5 -1 M-0.6 2 L0 2.5 L0.6 2" fill="none" />
        </g>
    );
}

function Correlation() {
    return (
        <g strokeLinecap="round" strokeLinejoin="round">
            {[1, -1].map((direction, index) => {
                const x = 14 + index * 112;
                const y = (i: number) => 60 - direction * (i - 2) * 17;
                const offsets = index === 0 ? [2, -11, 8, -6, 1] : [-4, 9, -7, 10, -1];
                return (
                    <g key={direction}>
                        <Sketch
                            drawable={sketch.line(x - 6, y(-0.3), x + 86, y(4.3), {
                                strokeWidth: 2,
                                seed: 702 + index,
                            })}
                            stroke={index === 0 ? 'series-1' : 'series-2'}
                        />
                        {offsets.map((offset, i) => (
                            <CatPoint key={i} x={x + 20 * i} y={y(i) + offset} positive={direction === 1} />
                        ))}
                    </g>
                );
            })}
            {axis(701)}
        </g>
    );
}

// Covariance: points rising together, with dashed lines at both means and a
// deviation rectangle from one point to where they cross.
function Covariance() {
    const points = [
        [34, 92],
        [58, 84],
        [80, 76],
        [100, 62],
        [122, 66],
        [142, 48],
        [164, 40],
        [188, 30],
    ] as const;
    const mx = 111;
    const my = 62;

    return (
        <>
            <Sketch
                drawable={sketch.rectangle(mx, 30, 188 - mx, my - 30, {
                    fill: 'fill',
                    fillStyle: 'hachure',
                    hachureGap: 6,
                    strokeWidth: 0.8,
                    roughness: 0.6,
                    seed: 90,
                })}
                stroke="series-1"
                fill="series-1"
            />
            <Sketch
                drawable={sketch.rectangle(34, my, mx - 34, 92 - my, {
                    fill: 'fill',
                    fillStyle: 'hachure',
                    hachureGap: 6,
                    strokeWidth: 0.8,
                    roughness: 0.6,
                    seed: 91,
                })}
                stroke="series-1"
                fill="series-1"
            />
            <Sketch
                drawable={sketch.line(mx, 14, mx, BASE, { strokeWidth: 1.6, seed: 92, disableMultiStroke: true })}
                stroke="series-3"
                dashed
            />
            <Sketch
                drawable={sketch.line(14, my, 206, my, { strokeWidth: 1.6, seed: 93, disableMultiStroke: true })}
                stroke="series-3"
                dashed
            />
            {points.map(([x, y], i) => dot(x, y, 9, 'series-2', 94 + i))}
            {axis(102)}
        </>
    );
}

// Degrees of freedom: points on a line around a fixed mean, the last one faded
// inside a dashed outline because the mean decides where it goes.
function Freedom() {
    const free = [44, 76, 98, 132, 150];
    const forced = 178;

    return (
        <>
            <Sketch
                drawable={sketch.line(110, 30, 110, BASE, { strokeWidth: 1.8, seed: 101, disableMultiStroke: true })}
                stroke="series-3"
                dashed
            />
            {free.map((x, i) => dot(x, BASE - 12, 15, 'series-1', 102 + i))}
            <Sketch
                drawable={sketch.rectangle(forced - 13, BASE - 26, 26, 26, {
                    strokeWidth: 1.2,
                    roughness: 0.6,
                    seed: 108,
                })}
                stroke="ink-3"
                dashed
            />
            <g opacity={0.45}>{dot(forced, BASE - 12, 15, 'series-1', 109)}</g>
            {axis(110)}
        </>
    );
}

function CountDistribution({ model, cutoff }: { model: DiscreteModel; cutoff: number }) {
    const masses = massGrid(model);
    const peak = Math.max(...masses.map((m) => m.probability));
    const width = 200 / masses.length;
    return (
        <>
            {masses.map(({ k, probability }, i) => {
                const height = (96 * probability) / peak;
                const tone = k <= cutoff ? 'series-1' : 'series-2';
                return (
                    <Sketch
                        key={k}
                        drawable={sketch.rectangle(12 + i * width, BASE - height, width - 4, height, {
                            fill: tone,
                            fillStyle: 'solid',
                            strokeWidth: 1.1,
                            roughness: 0.65,
                            seed: 851 + i,
                        })}
                        stroke={tone}
                        fill={tone}
                    />
                );
            })}
            {axis(850)}
        </>
    );
}

// Draw two shapes for each family, normalized to fit the card.
function DensityPair({ curves }: { curves: [(x: number) => number, (x: number) => number] }) {
    return (
        <>
            {curves.map((curve, i) => {
                const heights = Array.from({ length: 81 }, (_, j) => curve(j / 80));
                const peak = Math.max(...heights);
                const points = heights.map((h, j): [number, number] => [
                    10 + j * 2.5,
                    BASE - ((96 - 22 * i) * h) / peak,
                ]);
                const tone = i ? 'series-2' : 'series-1';
                return (
                    <g key={i}>
                        <Sketch
                            drawable={sketch.polygon([[10, BASE], ...points, [210, BASE]], {
                                strokeWidth: 0,
                                fill: tone,
                                fillStyle: 'hachure',
                                hachureAngle: i ? 38 : -38,
                                hachureGap: 6,
                                fillWeight: 1.2,
                                seed: 861 + i,
                            })}
                            fill={tone}
                        />
                        <Sketch
                            drawable={sketch.curve(points, { strokeWidth: 2.6, roughness: 0.55, seed: 865 + i })}
                            stroke={tone}
                        />
                    </g>
                );
            })}
            {axis(860)}
        </>
    );
}

function LargeNumbers() {
    const paths = [
        [21, 39, 30, 51, 44, 55, 50, 54, 58, 55, 59, 58, 61, 60, 59, 61, 60, 60],
        [98, 70, 84, 68, 76, 64, 71, 63, 66, 61, 65, 62, 60, 63, 61, 60, 61, 60],
    ];
    return (
        <>
            <Sketch drawable={sketch.line(7, 60, 215, 60, { strokeWidth: 2 })} stroke="series-2" dashed />
            {paths.map((path, index) => (
                <Sketch
                    key={index}
                    drawable={sketch.path(
                        path.map((y, i) => [8 + 12 * i, y]),
                        { roughness: 0.65, strokeWidth: 2.4, seed: 91 + index },
                    )}
                    stroke={index ? 'series-1' : 'series-3'}
                />
            ))}
            {dot(212, 60, 8, 'series-2', 102)}
        </>
    );
}

function CentralLimit() {
    return (
        <>
            {[0, 1, 2].map((i) => {
                const heights = [
                    [10, 4, 3, 2, 1, 1, 0],
                    [2, 6, 8, 5, 3, 1, 0],
                    [1, 3, 7, 9, 7, 3, 1],
                ][i];
                return (
                    <g key={i} transform={`translate(${i * 79} 0)`}>
                        {heights.map((height, j) =>
                            Array.from({ length: height }, (_, k) =>
                                dot(7 + j * 8, 96 - k * 8, 6, 'series-1', 870 + j + k * 10),
                            ),
                        )}
                        <Sketch drawable={sketch.line(1, 102, 61, 102, { seed: 992 + i, strokeWidth: 1.6 })} />
                    </g>
                );
            })}
            <Sketch
                drawable={sketch.curve(
                    Array.from({ length: 31 }, (_, i): [number, number] => [
                        158 + 2 * i,
                        98 - 79 * normal((i - 15) / 5.3),
                    ]),
                    { seed: 995, strokeWidth: 2.2 },
                )}
                stroke="series-2"
            />
        </>
    );
}

const PICTURES: Record<string, () => React.JSX.Element> = {
    'standard-deviation': Spread,
    covariance: Covariance,
    correlation: Correlation,
    'degrees-of-freedom': Freedom,
    'law-of-large-numbers': LargeNumbers,
    'central-limit-theorem': CentralLimit,
    'when-the-clt-fails': () => (
        <DensityPair curves={[(x) => normal((x - 0.5) * 9), (x) => 1 / (1 + ((x - 0.5) * 9) ** 2)]} />
    ),
    'binomial-distribution': () => <CountDistribution model={{ kind: 'binomial', n: 10, p: 0.6 }} cutoff={6} />,
    'geometric-distribution': () => <CountDistribution model={{ kind: 'geometric', p: 0.35 }} cutoff={3} />,
    'poisson-distribution': () => <CountDistribution model={{ kind: 'poisson', lambda: 3 }} cutoff={3} />,
    'beta-distribution': () => <DensityPair curves={[(x) => x ** 3 * (1 - x), (x) => x * (1 - x) ** 3]} />,
    'gamma-distribution': () => (
        <DensityPair curves={[(x) => x ** 2 * Math.exp(-12 * x), (x) => x ** 5 * Math.exp(-12 * x)]} />
    ),
    'chi-square-distribution': () => <DensityPair curves={[(x) => Math.exp(-7 * x), (x) => x * Math.exp(-7 * x)]} />,
    'cauchy-distribution': () => (
        <DensityPair curves={[(x) => 1 / (1 + ((x - 0.4) * 14) ** 2), (x) => 1 / (1 + ((x - 0.6) * 7) ** 2)]} />
    ),
    'weibull-distribution': () => (
        <DensityPair curves={[(x) => x ** 5 * Math.exp(-((1.8 * x) ** 6)), (x) => x * Math.exp(-((1.8 * x) ** 2))]} />
    ),
    'normal-distribution': () => <NormalCurve showArea />,
    'normal-curve': NormalCurve,
    'student-t': StudentT,
    't-distribution': StudentT,
    'why-t': WhyT,
    'why-t-draft': SamplingError,
    'normal-distributions-in-nature': NormalInNature,
    'sampling-distribution': CatSampling,
    'confidence-intervals': ConfidenceIntervals,
    'p-values': PValues,
    'sampling-distributions': Sampling,
    'linear-regression': Regression,
    'interaction-effects': Interaction,
    'odds-ratio-collapsibility': Collapsibility,
    marginalization: Marginalization,
    logit: Logit,
    'bayes-rule': Bayes,
};
