import { useUnits } from '@/hooks/useUnits';
import { measurement } from '@/lib/units';
import { Sketch, sketch } from './rough';

const outline = { strokeWidth: 2.5, roughness: 0.85, fill: 'x', fillStyle: 'solid' };
const hair = { strokeWidth: 1.7, roughness: 0.55, disableMultiStroke: true };

// A close-up of the gold cat from Critters, with one whisker marked for measurement.
export function WhiskerCat() {
    const length = measurement(useUnits(), 'cm');
    return (
        <g strokeLinecap="round" strokeLinejoin="round">
            <Sketch
                drawable={sketch.polygon(
                    [
                        [52, 43],
                        [54, 5],
                        [83, 24],
                        [106, 25],
                        [138, 6],
                        [139, 48],
                    ],
                    outline,
                )}
                fill="gold"
            />
            <Sketch
                drawable={sketch.polygon(
                    [
                        [59, 32],
                        [60, 16],
                        [73, 25],
                    ],
                    { ...outline, strokeWidth: 1.4 },
                )}
                fill="pink"
            />
            <Sketch
                drawable={sketch.polygon(
                    [
                        [118, 26],
                        [132, 17],
                        [133, 34],
                    ],
                    { ...outline, strokeWidth: 1.4 },
                )}
                fill="pink"
            />
            <Sketch drawable={sketch.ellipse(95, 63, 99, 90, outline)} fill="gold" />
            {[-1, 1].map((side) => (
                <g key={side} transform={'translate(95 0) scale(' + side + ' 1)'}>
                    <Sketch
                        drawable={sketch.curve(
                            [
                                [11, 52],
                                [16, 58],
                                [22, 58],
                                [27, 51],
                            ],
                            { strokeWidth: 3.2, roughness: 0.7 },
                        )}
                    />
                    <Sketch
                        drawable={sketch.curve(
                            [
                                [0, 73],
                                [5, 80],
                                [11, 80],
                                [14, 77],
                            ],
                            hair,
                        )}
                    />
                    <Sketch
                        drawable={sketch.curve(
                            [
                                [20, 73],
                                [51, 70],
                                [85, 71],
                            ],
                            hair,
                        )}
                    />
                    <Sketch
                        drawable={sketch.curve(
                            [
                                [19, 78],
                                [47, 82],
                                [76, 94],
                            ],
                            hair,
                        )}
                    />
                    {side < 0 && (
                        <Sketch
                            drawable={sketch.curve(
                                [
                                    [19, 68],
                                    [52, 60],
                                    [83, 57],
                                ],
                                hair,
                            )}
                        />
                    )}
                </g>
            ))}
            <Sketch
                drawable={sketch.polygon(
                    [
                        [89, 67],
                        [101, 67],
                        [95, 73],
                    ],
                    { ...outline, strokeWidth: 1.8 },
                )}
                fill="pink"
            />
            <Sketch
                drawable={sketch.curve(
                    [
                        [127, 67],
                        [159, 57],
                        [212, 57],
                    ],
                    { ...hair, strokeWidth: 3 },
                )}
                stroke="series-1"
            />
            <g transform="rotate(-6.7 127 67)">
                {[127, 212].map((x) => (
                    <Sketch key={x} drawable={sketch.line(x, 42, x, 63, hair)} stroke="series-1" dash="3 4" />
                ))}
                <Sketch drawable={sketch.line(127, 42, 212, 42, hair)} stroke="series-1" />
                <Sketch
                    drawable={sketch.path(
                        [
                            [134, 37],
                            [127, 42],
                            [134, 47],
                        ],
                        hair,
                    )}
                    stroke="series-1"
                />
                <Sketch
                    drawable={sketch.path(
                        [
                            [205, 37],
                            [212, 42],
                            [205, 47],
                        ],
                        hair,
                    )}
                    stroke="series-1"
                />
            </g>
            <text x="177" y="26" textAnchor="middle" className="fill-series-1 font-mono text-[17px] font-bold">
                {length.format(7)}
            </text>
        </g>
    );
}
