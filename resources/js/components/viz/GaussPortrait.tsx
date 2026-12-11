import { memo } from 'react';

import { Sketch, sketch } from './rough';

// Carl Friedrich Gauss in a witch's hat shaped like a bivariate normal surface,
// smiling a normal curve. Every shape is fixed, so the sketch is the same on
// every load.

const line = { strokeWidth: 1.6, roughness: 0.8 };
const solid = { ...line, fill: 'x', fillStyle: 'solid' };
const hatched = { ...line, fill: 'x', fillStyle: 'hachure', hachureGap: 4, hachureAngle: -50 };

// The hat seen from the side: a normal curve standing on the brim, 3 SDs each way.
const HAT_BASE = 80;
const HAT_HEIGHT = 78;
const HAT_SD = 20;
const HAT = Array.from({ length: 49 }, (_, i): [number, number] => {
    const z = (i - 24) / 8;

    return [80 + z * HAT_SD, HAT_BASE - HAT_HEIGHT * Math.exp((-z * z) / 2)];
});

// Contours of the surface, at a quarter, half, and three quarters of its height,
// drawn as ellipses in perspective around the cone.
const CONTOURS = [0.25, 0.5, 0.75].map((level) => {
    const halfWidth = HAT_SD * Math.sqrt(-2 * Math.log(level));

    return { y: HAT_BASE - HAT_HEIGHT * level, width: 2 * halfWidth, height: 0.3 * halfWidth };
});

// The mouth: a normal curve turned upside down, so its peak dips into a smile.
const MOUTH = Array.from({ length: 17 }, (_, i): [number, number] => {
    const z = (i - 8) / 3.4;

    return [80 + z * 7, 138 + 9 * Math.exp((-z * z) / 2)];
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
            <Sketch drawable={sketch.curve(MOUTH, { ...line, roughness: 0.4, seed: 9 })} />

            {/* The hat: a bivariate normal surface, its contours, and a brim */}
            <Sketch drawable={sketch.polygon(HAT, { ...hatched, roughness: 0.5, seed: 10 })} fill="ink" />
            {CONTOURS.map((contour, i) => (
                <Sketch
                    key={i}
                    drawable={sketch.ellipse(80, contour.y, contour.width, contour.height, {
                        strokeWidth: 1.4,
                        roughness: 0.5,
                        seed: 20 + i,
                    })}
                    stroke="series-1"
                />
            ))}
            <Sketch drawable={sketch.ellipse(80, 82, 150, 18, { ...hatched, seed: 12 })} fill="ink" />
        </svg>
    );
});
