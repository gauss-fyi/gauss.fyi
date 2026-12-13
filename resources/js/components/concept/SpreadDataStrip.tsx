import { Select } from '@/components/controls/Select';
import { CritterIcon } from '@/components/viz/Critters';
import { ShapePad } from '@/components/viz/ShapePad';
import { type CritterId, SIZES, SUBJECTS, critterOf } from '@/lib/spread';

import { DataStrip } from './DataStrip';
import type { SpreadData } from './useSpreadData';

interface Props {
    data: SpreadData;
    // Opens the first step, where the data is made.
    onEdit: () => void;
}

// The data maker, folded into a bar pinned to the top of later steps, so the
// data can change while every figure and calculation below follows it. The
// small drawing box redraws the distribution from any step.
export function SpreadDataStrip({ data, onEdit }: Props) {
    const { critter, subject, n } = data;
    const hidden = 'max-sm:hidden';

    return (
        <DataStrip>
            <ShapePad axis={critter} shape={data.shape} onChange={data.reshape} height={64} />
            <div className="flex items-center gap-2 sm:flex-wrap">
                <span className="max-[24rem]:hidden">
                    <CritterIcon id={critter.id} size={28} />
                </span>
                <p className="min-w-0 flex-1 font-mono text-xs text-ink-2 sm:hidden">
                    <span className="whitespace-nowrap">n = {n},</span> {critter.measure}
                </p>
                <Select
                    className={hidden}
                    label="Subject"
                    value={critter.id}
                    options={SUBJECTS.map((option) => ({
                        value: option.id,
                        label: option.many[0].toUpperCase() + option.many.slice(1),
                    }))}
                    onChange={(value) => data.choose(critterOf(value as CritterId, critter.measureId))}
                />
                <Select
                    className={hidden}
                    label="Unit"
                    value={critter.measureId}
                    options={subject.measures.map((option) => ({
                        value: option.id,
                        label: `${option.measure} (${option.unit})`,
                    }))}
                    onChange={(value) => data.choose(critterOf(critter.id, value))}
                />
                <Select
                    className={hidden}
                    label="How many"
                    mono
                    value={String(n)}
                    options={SIZES.map((size) => ({ value: String(size), label: `n = ${size}` }))}
                    onChange={(value) => data.resize(Number(value))}
                />
                <div className="ml-auto flex shrink-0 gap-2">
                    <button type="button" className="btn btn-sm" onClick={data.drawAtRandom}>
                        <span className="sm:hidden">Redraw</span>
                        <span className="max-sm:hidden">Draw at random</span>
                    </button>
                    <button type="button" className="btn btn-sm" onClick={onEdit}>
                        Edit data
                    </button>
                </div>
            </div>
        </DataStrip>
    );
}
