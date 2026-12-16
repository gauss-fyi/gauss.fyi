import { Critter } from './Critters';
import { Sketch, sketch } from './rough';

const solid = { fill: 'x', fillStyle: 'solid', strokeWidth: 1.7, roughness: 0.8 };

export function CatTrail() {
    return (
        <g strokeLinecap="round" strokeLinejoin="round">
            <Sketch drawable={sketch.rectangle(12, 53, 47, 40, solid)} fill="sky" />
            <Sketch
                drawable={sketch.polygon(
                    [
                        [5, 54],
                        [34, 27],
                        [66, 54],
                    ],
                    solid,
                )}
                fill="series-2"
            />
            <Sketch drawable={sketch.rectangle(37, 68, 14, 25, solid)} fill="gold" />
            <Sketch drawable={sketch.rectangle(19, 64, 10, 11, solid)} fill="water" />
            <Sketch drawable={sketch.line(5, 94, 67, 94)} />
            <Sketch
                drawable={sketch.curve(
                    [
                        [44, 94],
                        [58, 107],
                        [107, 97],
                        [124, 73],
                        [106, 60],
                        [86, 66],
                        [79, 46],
                        [102, 25],
                        [143, 20],
                        [156, 48],
                        [132, 53],
                        [135, 33],
                        [172, 27],
                        [192, 48],
                        [187, 89],
                    ],
                    { strokeWidth: 2.6, disableMultiStroke: true },
                )}
                stroke="series-1"
                dash="5 5"
            />
            <Sketch drawable={sketch.line(155, 95, 155, 73, { strokeWidth: 3 })} />
            <Sketch drawable={sketch.ellipse(155, 71, 25, 31, solid)} fill="series-3" />
            <Sketch drawable={sketch.line(138, 96, 214, 96)} />
            <g transform="translate(190 95) scale(1.27)">
                <Critter id="cats" />
            </g>
        </g>
    );
}
