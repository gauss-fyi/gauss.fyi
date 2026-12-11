import { memo } from 'react';

import { Sketch, sketch } from './rough';

// Carl Friedrich Gauss in a witch's hat shaped like a bivariate normal surface,
// with a bell-curve buckle on its band, bell-curve eyebrows, a peaked-normal cravat, a skewed nose, normal-curve
// ears, and a normal-curve smile. Every shape is fixed, so the sketch is the same on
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

// Contours of the surface, at half and most of its height,
// drawn as ellipses in perspective around the cone.
const CONTOURS = [0.5, 0.78].map((level) => {
    const halfWidth = HAT_SD * Math.sqrt(-2 * Math.log(level));

    return { y: HAT_BASE - HAT_HEIGHT * level, width: 2 * halfWidth, height: 0.3 * halfWidth };
});

// Where the hat's side is at a height above the brim, as a half-width.
const hatHalfWidth = (y: number) => HAT_SD * Math.sqrt(-2 * Math.log((HAT_BASE - y) / HAT_HEIGHT));

// A band around the bottom of the hat, following its flare.
const BAND_TOP = 59;
const BAND_BOTTOM = 72;
const BAND: [number, number][] = [
    [80 - hatHalfWidth(BAND_TOP), BAND_TOP],
    [80 + hatHalfWidth(BAND_TOP), BAND_TOP],
    [80 + hatHalfWidth(BAND_BOTTOM), BAND_BOTTOM],
    [80 - hatHalfWidth(BAND_BOTTOM), BAND_BOTTOM],
];

// A small normal curve centered at `x` on a baseline at `y`, `width` wide on
// each side and `height` tall: the buckle and the eyebrows.
const bell = (x: number, y: number, width: number, height: number) =>
    Array.from({ length: 21 }, (_, i): [number, number] => {
        const z = (i - 10) / 3.4;

        return [x + (z * width) / 3, y - height * Math.exp((-z * z) / 2)];
    });

// The ears: normal curves on their sides, peeking out between the curls, their
// baselines tucked just inside the face.
const ear = (side: 1 | -1) =>
    Array.from({ length: 17 }, (_, i): [number, number] => {
        const z = (i - 8) / 2.7;

        return [80 + side * (33 + 11 * Math.exp((-z * z) / 2)), 118 + z * 4];
    });
const EAR_LEFT = ear(-1);
const EAR_RIGHT = ear(1);

// The cravat: a sharply peaked normal curve hanging from the collar.
const CRAVAT = Array.from({ length: 33 }, (_, i): [number, number] => {
    const z = (i - 16) / 5.3;

    return [80 + z * 6, 158 + 28 * Math.exp((-z * z) / 2)];
});

// The nose: a steep, skewed density, t³e^(−3t) peaking at t = 1, turned on its
// side. Its baseline runs up the bridge, so the peak is the tip and the long
// tail climbs to the brow; a short stroke to the right is the nostril.
const NOSE: [number, number][] = [
    [86, 131],
    ...Array.from({ length: 28 }, (_, i): [number, number] => {
        const t = 0.6 + i / 8;
        const density = t ** 3 * Math.exp(3 - 3 * t);

        return [83 - 9 * density, 133 - t * 4.8];
    }),
];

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
            <Sketch drawable={sketch.polygon(CRAVAT, { ...solid, roughness: 0.4, seed: 2 })} fill="card" />

            {/* Hair, then the face over it */}
            {[...curls(-1), ...curls(1)].map((curl, i) => (
                <Sketch key={i} drawable={curl} stroke="ink-3" />
            ))}
            {[EAR_LEFT, EAR_RIGHT].map((ear, i) => (
                <Sketch
                    key={i}
                    drawable={sketch.polygon(ear, { ...solid, roughness: 0.4, seed: 30 + i })}
                    fill="card"
                />
            ))}
            <Sketch drawable={sketch.ellipse(80, 118, 72, 84, { ...solid, seed: 3 })} fill="card" />

            {/* Eyes, brows, nose, and a small, knowing smile */}
            <Sketch drawable={sketch.circle(67, 112, 5, { ...solid, seed: 4 })} fill="ink" />
            <Sketch drawable={sketch.circle(93, 112, 5, { ...solid, seed: 5 })} fill="ink" />
            <Sketch drawable={sketch.curve(bell(66, 103, 9, 4), { ...line, roughness: 0.3, seed: 6 })} stroke="ink-3" />
            <Sketch drawable={sketch.curve(bell(94, 103, 9, 4), { ...line, roughness: 0.3, seed: 7 })} stroke="ink-3" />
            <Sketch drawable={sketch.curve(NOSE, { ...line, roughness: 0.3, seed: 8 })} />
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
                    stroke="ink-3"
                />
            ))}
            <Sketch drawable={sketch.polygon(BAND, { ...solid, seed: 11 })} fill="ink-2" />
            <Sketch
                drawable={sketch.polygon(bell(80, 71, 15, 11), {
                    ...solid,
                    strokeWidth: 2.2,
                    roughness: 0.4,
                    seed: 13,
                })}
                stroke="gold"
                fill="card"
            />
            <Sketch
                drawable={sketch.line(80, 59, 80, 71, { strokeWidth: 1.8, roughness: 0.3, seed: 14 })}
                stroke="gold"
            />
            <Sketch drawable={sketch.ellipse(80, 82, 150, 18, { ...hatched, seed: 12 })} fill="ink" />
        </svg>
    );
});
