import { Choices } from '@/components/controls/Choices';
import { NumberControl } from '@/components/controls/NumberControl';
import { Derivation } from '@/components/math/Derivation';
import { Readout } from '@/components/viz/chart';
import { compareHeights, StudentPlot, tailAreas } from '@/components/viz/StudentPlot';
import { useStats } from '@/hooks/useStats';
import { decimal } from '@/lib/normalCurve';
import type { Stats } from '@/lib/stats';
import { DF, POINT, type StudentProps } from '@/lib/studentT';
import { type Step, Walkthrough } from './Walkthrough';

const row = 'flex flex-wrap items-center justify-center gap-3';
const pct = (p: number) => (p < 0.0001 ? '<0.01%' : (p * 100).toFixed(2) + '%');
const tex = (v: number) => decimal(v).replace(/e(-?\d+)/, String.raw`\times 10^{$1}`);
const num = (v: number) => Number(v.toFixed(5));

function Comparison({ state, update, stats }: StudentProps & { stats: Stats }) {
    const { step, df, location, distance, normalized, cutoff } = state;
    const x = step === 3 ? distance : step === 6 ? -location : state.x;
    const { normal, t, normalPeak, tPeak } = compareHeights(stats, df, x);
    const square = num(x * x);
    const exponent = (df + 1) / 2;
    const select = (x: number) => update({ x });
    const common = { stats, df };
    const normalName = step === 6 ? 'Normal likelihood' : 'Normal height';
    const studentName = step === 6 ? 't likelihood' : 't height';
    const [normalTail, tTail] = tailAreas(stats, df, step === 5 ? cutoff : 2);
    return (
        <div className="flex min-w-0 flex-col gap-4 py-2">
            <div className={row}>
                <NumberControl
                    label="Degrees of freedom (ν)"
                    {...DF}
                    value={df}
                    presets={[1, 2, 4, 10, 30, 100, 200]}
                    onChange={(df) => update({ df })}
                />
            </div>
            {step === 4 && (
                <Choices
                    label="Scaling"
                    options={[
                        { key: '0', label: 'Set both peaks to 1' },
                        { key: '1', label: 'Set both areas to 1' },
                    ]}
                    selected={String(normalized)}
                    onSelect={(key) => update({ normalized: Number(key) })}
                />
            )}
            <StudentPlot
                {...common}
                location={step === 6 ? location : 0}
                point={step === 6 ? 0 : step >= 1 && step <= 3 ? x : undefined}
                pick={step === 1 || step === 2 ? select : undefined}
                tails={step === 5 ? cutoff : undefined}
                unscaled={step === 3 || (step === 4 && !normalized)}
            />
            <div className={row}>
                {(step === 1 || step === 2) && <NumberControl label="x" {...POINT} value={x} onChange={select} />}
                {step === 3 && (
                    <NumberControl
                        label="Distance from zero"
                        {...POINT}
                        min={0}
                        value={distance}
                        onChange={(distance) => update({ distance })}
                    />
                )}
                {step === 5 && (
                    <NumberControl
                        label="Cutoff"
                        min={0}
                        max={4}
                        step={0.01}
                        value={cutoff}
                        presets={[1, 1.96, 2, 3]}
                        onChange={(cutoff) => update({ cutoff })}
                    />
                )}
                {step === 6 && (
                    <NumberControl
                        label="Center"
                        min={-3}
                        max={3}
                        step={0.05}
                        value={location}
                        presets={[0, 1, 2, 3]}
                        onChange={(location) => update({ location })}
                    />
                )}
            </div>
            {step === 0 && (
                <div className={row}>
                    <Readout
                        items={[
                            ['Normal peak', decimal(normalPeak)],
                            ['t peak', decimal(tPeak)],
                        ]}
                    />
                    <Readout
                        items={[
                            ['Normal P(|X| > 2)', pct(normalTail)],
                            ['t P(|X| > 2)', pct(tTail)],
                        ]}
                    />
                </div>
            )}
            {(step === 1 || step === 2 || step === 6) && (
                <div className={row}>
                    <Readout
                        items={[
                            [normalName, decimal(normal)],
                            [studentName, decimal(t)],
                        ]}
                    />
                </div>
            )}
            {step === 1 && (
                <>
                    <Derivation
                        lines={[
                            String.raw`f(${x})&= C\,e^{-${square}/2}`,
                            String.raw`&\approx ${tex(normalPeak)}\times ${tex(normal / normalPeak)}`,
                            String.raw`&\approx ${tex(normal)}`,
                        ]}
                    />
                    <Derivation
                        lines={[
                            String.raw`f_{${df}}(${x})&= C_{${df}}\left(1+\frac{${square}}{${df}}\right)^{-${exponent}}`,
                            String.raw`&\approx ${tex(tPeak)}\times ${tex(t / tPeak)}`,
                            String.raw`&\approx ${tex(t)}`,
                        ]}
                    />
                </>
            )}
            {step === 2 && (
                <Derivation
                    lines={[
                        String.raw`x^2&=(${x})^2=${square}`,
                        String.raw`-\frac{x^2}{2}&=${num(-square / 2)}`,
                        String.raw`1+\frac{x^2}{\nu}&=1+\frac{${square}}{${df}}`,
                        String.raw`&\approx ${decimal(1 + square / df)}`,
                        String.raw`-\frac{\nu+1}{2}&=-${exponent}`,
                    ]}
                />
            )}
            {step === 3 && (
                <>
                    <div className={row}>
                        <Readout
                            items={[
                                ['Normal (% of peak)', pct(normal / normalPeak)],
                                ['t (% of peak)', pct(t / tPeak)],
                            ]}
                        />
                    </div>
                    <Derivation
                        lines={[
                            String.raw`e^{-${square}/2}&\approx ${tex(normal / normalPeak)}`,
                            String.raw`\left(1+\frac{${square}}{${df}}\right)^{-${exponent}}&\approx ${tex(t / tPeak)}`,
                        ]}
                    />
                </>
            )}
            {step === 4 && (
                <>
                    <div className={row}>
                        <Readout
                            items={[
                                ['Normal area', normalized ? '1' : decimal(1 / normalPeak)],
                                ['t area', normalized ? '1' : decimal(1 / tPeak)],
                            ]}
                        />
                    </div>
                    <Derivation
                        lines={[
                            String.raw`C&=\frac{1}{\sqrt{2\pi}}\approx ${tex(normalPeak)}`,
                            String.raw`C_{${df}}&=\frac{\Gamma(${exponent})}{\sqrt{${df}\pi}\,\Gamma(${df / 2})}`,
                            String.raw`&\approx ${tex(tPeak)}`,
                        ]}
                    />
                </>
            )}
            {step === 5 && (
                <div className={row}>
                    <Readout
                        items={[
                            ['Normal (both tails)', pct(normalTail)],
                            ['t (both tails)', pct(tTail)],
                        ]}
                    />
                </div>
            )}
            {step === 6 && (
                <div className={row}>
                    <Readout
                        items={[
                            ['Observation', 0],
                            ['Normal (% of max)', pct(normal / normalPeak)],
                            ['t (% of max)', pct(t / tPeak)],
                        ]}
                    />
                </div>
            )}
        </div>
    );
}

export function StudentTWalkthrough(props: StudentProps) {
    const stats = useStats();
    const plot = stats ? <Comparison {...props} stats={stats} /> : <div role="status">Loading curves…</div>;
    const steps: Step[] = [
        {
            label: 'Two curves',
            title: 'The t-distribution and the normal curve',
            slots: { curves: plot },
            figure: null,
        },
        {
            label: 'Height at a point',
            title: 'Calculating the height of each curve',
            slots: { height: plot },
            figure: null,
        },
        {
            label: 'Distance from zero',
            title: 'The degrees of freedom in the formula',
            slots: { distance: plot },
            figure: null,
        },
        {
            label: 'The tails',
            title: 'Why the t curve has heavier tails',
            slots: { tails: plot },
            figure: null,
            level: 'Intermediate',
        },
        {
            label: 'The normalizing constant',
            title: 'Making the area under each curve equal to 1',
            slots: { scale: plot },
            figure: null,
            level: 'Intermediate',
        },
        {
            label: 'Tail probabilities',
            title: 'Comparing probabilities in the tails',
            slots: { probability: plot },
            figure: null,
        },
        {
            label: 'Likelihood',
            title: 'How much does a distant observation count?',
            slots: { likelihood: plot },
            figure: null,
            level: 'Intermediate',
        },
    ];
    return <Walkthrough steps={steps} current={props.state.step} onChange={(step) => props.update({ step })} />;
}
