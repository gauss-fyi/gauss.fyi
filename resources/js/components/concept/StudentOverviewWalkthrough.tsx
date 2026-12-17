import { NumberControl } from '@/components/controls/NumberControl';
import { Readout } from '@/components/viz/chart';
import { StudentPlot, tailAreas } from '@/components/viz/StudentPlot';
import { useStats } from '@/hooks/useStats';
import { DF, type StudentProps } from '@/lib/studentT';
import { Walkthrough } from './Walkthrough';

function Comparison({ state: { df }, update }: StudentProps) {
    const stats = useStats();
    if (!stats) return <div role="status">Loading curves…</div>;
    const [normal, t] = tailAreas(stats, df, 1.96);
    return (
        <div className="flex min-w-0 flex-col items-center gap-4 py-2">
            <NumberControl
                label="Degrees of freedom (ν)"
                {...DF}
                value={df}
                presets={[1, 2, 4, 10, 30, 100, 200]}
                onChange={(df) => update({ df })}
            />
            <div className="w-full">
                <StudentPlot stats={stats} df={df} tails={1.96} />
            </div>
            <Readout
                items={[
                    ['Normal (both tails)', (normal * 100).toFixed(2) + '%'],
                    ['t (both tails)', (t * 100).toFixed(2) + '%'],
                ]}
            />
        </div>
    );
}

export function StudentOverviewWalkthrough(props: StudentProps) {
    return (
        <Walkthrough
            steps={[
                {
                    label: 'Heavier tails',
                    title: 'How does the t-distribution differ from the normal distribution?',
                    figure: null,
                    slots: { comparison: <Comparison {...props} /> },
                },
            ]}
            current={0}
            onChange={() => {}}
        />
    );
}
