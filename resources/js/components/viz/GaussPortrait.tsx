import { memo } from 'react';

import { Sketch, sketch } from './rough';

// Carl Friedrich Gauss in a pilgrim hat whose buckle is a normal curve. Every
// shape is fixed, so the sketch is the same on every load.

const line = { strokeWidth: 1.6, roughness: 0.8 };
const solid = { ...line, fill: 'x', fillStyle: 'solid' };
const hatched = { ...line, fill: 'x', fillStyle: 'hachure', hachureGap: 4, hachureAngle: -50 };

// The buckle's bell, centered in a 36 × 24 frame at (62, 50).
const BELL = Array.from({ length: 25 }, (_, i): [number, number] => {
    const z = (i - 12) / 4;

    return [65 + i * 1.25, 70 - 15 * Math.exp((-z * z) / 2)];
});

// White curls on each side of the head, below the brim.
const curls = (side: 1 | -1) =>
    [0, 1, 2, 3].map((i) =>
        sketch.ellipse(80 + side * (44 - i * 1.5), 100 + i * 11, 16, 14, {
            ...line,
            seed: 40 + i + (side > 0 ? 10 : 0),
        }),
    );

export const GaussPortrait = memo(function GaussPortrait() {
    return (
        <svg viewBox="0 0 160 210" className="h-full w-full" aria-hidden="true">
            {/* Coat and cravat */}
            <Sketch
                drawable={sketch.polygon(
                    [
                        [18, 210],
                        [34, 172],
                        [60, 160],
                        [100, 160],
                        [126, 172],
                        [142, 210],
                    ],
                    { ...hatched, seed: 1 },
                )}
                fill="ink-2"
            />
            <Sketch
                drawable={sketch.polygon(
                    [
                        [62, 158],
                        [80, 186],
                        [98, 158],
                    ],
                    { ...solid, seed: 2 },
                )}
                fill="card"
            />

            {/* Hair, then the face over it */}
            {[...curls(-1), ...curls(1)].map((curl, i) => (
                <Sketch key={i} drawable={curl} stroke="ink-3" />
            ))}
            <Sketch drawable={sketch.ellipse(80, 118, 72, 84, { ...solid, seed: 3 })} fill="card" />

            {/* Eyes, brows, nose, and a small, knowing smile */}
            <Sketch drawable={sketch.circle(67, 112, 5, { ...solid, seed: 4 })} fill="ink" />
            <Sketch drawable={sketch.circle(93, 112, 5, { ...solid, seed: 5 })} fill="ink" />
            <Sketch drawable={sketch.line(60, 102, 72, 100, { ...line, seed: 6 })} stroke="ink-3" />
            <Sketch drawable={sketch.line(88, 100, 100, 102, { ...line, seed: 7 })} stroke="ink-3" />
            <Sketch
                drawable={sketch.path(
                    [
                        [81, 114],
                        [76, 131],
                        [84, 132],
                    ],
                    { ...line, seed: 8 },
                )}
            />
            <Sketch
                drawable={sketch.curve(
                    [
                        [69, 142],
                        [80, 148],
                        [92, 141],
                    ],
                    { ...line, seed: 9 },
                )}
            />

            {/* Pilgrim hat: crown, band, brim, and the bell-curve buckle */}
            <Sketch
                drawable={sketch.polygon(
                    [
                        [46, 8],
                        [114, 8],
                        [122, 80],
                        [38, 80],
                    ],
                    { ...hatched, seed: 10 },
                )}
                fill="ink"
            />
            <Sketch drawable={sketch.rectangle(41, 56, 78, 20, { ...solid, seed: 11 })} fill="ink-2" />
            <Sketch drawable={sketch.ellipse(80, 82, 140, 18, { ...hatched, seed: 12 })} fill="ink" />
            <Sketch
                drawable={sketch.rectangle(62, 50, 36, 24, { ...solid, strokeWidth: 2.4, seed: 13 })}
                stroke="gold"
                fill="card"
            />
            <Sketch drawable={sketch.curve(BELL, { strokeWidth: 2, roughness: 0.5, seed: 14 })} stroke="series-1" />
        </svg>
    );
});
