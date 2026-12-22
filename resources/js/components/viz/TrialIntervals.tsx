import { IntervalStrip, intervalColumns as columns } from './IntervalStrip';
import { RejectionRates } from './RejectionRates';
import { useEffect, useRef, useState } from 'react';
import { trialAt, type compareTrials, type TrialScenario } from '@/lib/studentT';

const fixed = (value: number) =>
    (Math.abs(value) < 0.05 && value !== 0 ? value.toPrecision(2) : value.toFixed(1)).replace('-', '−');
type Props = ReturnType<typeof compareTrials> & { df: number; values: Float64Array; scenario: TrialScenario };
const names = ['Normal', 'Student’s t'];

function FalsePositiveRates({ methods, count, scenario }: Pick<Props, 'methods' | 'count' | 'scenario'>) {
    return (
        <div>
            <RejectionRates
                title="False positives"
                subtitle={
                    count.toLocaleString('en-US') +
                    (count === 1 ? ' experiment' : ' experiments') +
                    ' · True difference = 0'
                }
                names={names}
                count={count}
                errors={methods.map((method) => method.errors)}
            />
            {scenario === 'drug' && (
                <div className="mt-5 text-sm text-ink-2">
                    <strong className="text-ink">False positives suggesting the drug helps</strong>
                    <dl className="mt-1 grid grid-cols-[auto_1fr_auto] gap-x-2 gap-y-1 tabular-nums">
                        {methods.map(({ belowZero }, i) => (
                            <div key={names[i]} className="contents">
                                <dt>{names[i]}</dt>
                                <dd className="text-right">
                                    {count
                                        ? belowZero.toLocaleString('en-US') + ' of ' + count.toLocaleString('en-US')
                                        : '—'}
                                </dd>
                                <dd className="text-right font-mono font-bold text-ink">
                                    {count ? ((100 * belowZero) / count).toFixed(2) + '%' : '—'}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>
            )}
        </div>
    );
}

type Trial = ReturnType<typeof trialAt>;
const decision = (rejects: boolean) => (rejects ? 'Reject H₀' : 'Do not reject H₀');
const decimal = (value: number) => value.toFixed(3).replace('-', '−');

function TrialDetails({ trial, close, scenario }: { trial: Trial; close: () => void; scenario: TrialScenario }) {
    const drug = scenario === 'drug';
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const element = dialog.current!;
        element.showModal();
        return () => element.close();
    }, []);
    return (
        <dialog
            ref={dialog}
            aria-labelledby="trial-heading"
            closedby="any"
            onCancel={close}
            onClose={close}
            className="m-auto max-h-[90dvh] w-[min(30rem,94vw)] overflow-y-auto rounded-2xl border border-rule bg-card p-4 text-sm text-ink shadow-xl backdrop:bg-black/20 sm:p-5"
        >
            <div className="flex items-center justify-between">
                <h3 id="trial-heading" className="text-lg font-bold">
                    Trial #{trial.number.toLocaleString('en-US')}
                </h3>
                <button
                    type="button"
                    aria-label="Close"
                    onClick={close}
                    className="size-9 rounded-full text-2xl hover:bg-paper-2"
                >
                    ×
                </button>
            </div>
            <div className="mb-3 text-ink-2">
                {(trial.n / 2).toLocaleString('en-US')} {drug ? 'patients' : 'students'} per group · True difference = 0
            </div>
            <table className="w-full text-right tabular-nums">
                <thead>
                    <tr className="border-b border-rule">
                        <th scope="col" className="py-1 text-left">
                            {drug ? 'Group' : 'Curriculum'}
                        </th>
                        <th scope="col">{drug ? 'Mean (min)' : 'Mean'}</th>
                        <th scope="col">Sample SD</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <th scope="row" className="pt-1 text-left font-normal">
                            {drug ? 'Drug' : 'New'}
                        </th>
                        <td>{decimal(trial.newMean)}</td>
                        <td>{decimal(trial.newSd)}</td>
                    </tr>
                    <tr>
                        <th scope="row" className="text-left font-normal">
                            {drug ? 'Placebo' : 'Existing'}
                        </th>
                        <td>{decimal(trial.existingMean)}</td>
                        <td>{decimal(trial.existingSd)}</td>
                    </tr>
                </tbody>
            </table>
            <dl className="my-4 grid grid-cols-[1fr_auto] gap-1 rounded-xl bg-paper-2 p-3 tabular-nums">
                <dt>Mean difference {drug ? '(drug − placebo)' : '(new − existing)'}</dt>
                <dd className="text-right font-semibold">{decimal(trial.mean)}</dd>
                <dt>Standard error</dt>
                <dd className="text-right">{decimal(trial.standardError)}</dd>
                <dt>Test statistic</dt>
                <dd className="text-right">{decimal(trial.statistic)}</dd>
                <dt>Degrees of freedom</dt>
                <dd className="text-right">{(trial.n - 2).toLocaleString('en-US')}</dd>
            </dl>
            {trial.intervals.map(({ cutoff, half, rejects }, i) => (
                <div key={names[i]} className="mt-3 border-t border-rule pt-2">
                    <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
                        <span>
                            {names[i]} · ±{decimal(cutoff)} SE
                        </span>
                        <span className={rejects ? 'text-red' : ''}>{decision(rejects)}</span>
                    </div>
                    <div className="text-ink-2 tabular-nums">
                        95% CI from {decimal(trial.mean - half)} to {decimal(trial.mean + half)}
                        {drug ? ' minutes' : ''}
                    </div>
                </div>
            ))}
        </dialog>
    );
}

export function TrialIntervals({ methods, span, count, df, values, scenario }: Props) {
    const unit = scenario === 'drug' ? 'minutes' : 'points';
    const [selected, setSelected] = useState<number>();
    const [details, setDetails] = useState<Trial>();
    const panels = useRef<(HTMLDivElement | null)[]>([]);
    return (
        <div className="@container min-w-0">
            <div className="grid gap-y-5 @xl:grid-cols-2 @xl:divide-x @xl:divide-rule">
                {methods.map((method, index) => (
                    <div key={names[index]} className="min-w-0 @xl:first:pr-4 @xl:last:pl-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-1">
                            <strong className="text-base text-ink sm:text-lg">{names[index]}</strong>
                            <span className="font-mono text-xs text-ink-2">±{method.cutoff.toFixed(3)} SE</span>
                        </div>
                        <div className="mb-3 flex justify-between text-xs text-ink-2">
                            <span>{index === 0 ? 'z cutoff' : `t cutoff · ${df} df`}</span>
                            <span>True difference = 0</span>
                        </div>
                        <div className={`${columns} mb-1 text-xs font-semibold text-ink-2`}>
                            <span>Trial #</span>
                            <span className="text-center">95% CI</span>
                            <span className="text-right">Decision</span>
                        </div>
                        <IntervalStrip
                            panelRef={(element) => {
                                panels.current[index] = element;
                            }}
                            label={`${names[index]} trial history`}
                            count={count}
                            span={span}
                            selected={selected}
                            onHighlight={setSelected}
                            onScroll={(top) => {
                                const other = panels.current[1 - index];
                                if (other && other.scrollTop !== top) other.scrollTop = top;
                            }}
                            rowAt={(number) => {
                                const trial = trialAt(values, number, df + 2, methods);
                                const { mean } = trial;
                                const { half, rejects } = trial.intervals[index];
                                return {
                                    mean,
                                    half,
                                    misses: rejects,
                                    decision: decision(rejects),
                                    description: `Trial ${number}, ${names[index]}, 95% CI ${decimal(mean - half)} to ${decimal(mean + half)} ${unit}, ${decision(rejects)}`,
                                    dialog: true,
                                    select: () => setDetails(trial),
                                };
                            }}
                        />
                        <div className={columns}>
                            <div className="col-start-2 mx-1 text-center text-xs text-ink-2">
                                <div className="relative flex justify-between pt-1 font-mono text-[10px] @xs:text-xs">
                                    <span>−{fixed(span)}</span>
                                    <span className="absolute left-1/2 -translate-x-1/2">0</span>
                                    <span>+{fixed(span)}</span>
                                </div>
                            </div>
                        </div>
                        <div className="mt-1 text-center text-xs text-ink-2">Mean difference ({unit})</div>
                    </div>
                ))}
            </div>
            <FalsePositiveRates scenario={scenario} methods={methods} count={count} />
            {details && <TrialDetails scenario={scenario} trial={details} close={() => setDetails(undefined)} />}
        </div>
    );
}
