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

const rowHeight = 32;
const visible = 4;
const columns = 'grid grid-cols-[4rem_minmax(0,1fr)_6.25rem] items-center gap-x-1';

export function TrialIntervals({ methods, span, count, df, values, scenario }: Props) {
    const unit = scenario === 'drug' ? 'minutes' : 'points';
    const [selected, setSelected] = useState<number>();
    const [details, setDetails] = useState<Trial>();
    const panels = useRef<(HTMLDivElement | null)[]>([]);
    const [scroll, setScroll] = useState(0);
    // Keep the scroll track within browser height limits at a million experiments.
    const stride = count > 500_000 ? rowHeight / 2 : rowHeight;
    const first = Math.min(Math.floor(scroll / stride), Math.max(0, count - visible));
    const start = Math.max(0, first - 1);
    const end = Math.min(count, first + visible + 2);
    const rows = Array.from({ length: end - start }, (_, i) => trialAt(values, count - start - i, df + 2, methods));
    const position = (value: number) => 50 + (50 * value) / span;
    const active = rows.some((r) => r.number === selected) ? selected : count - first;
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
                        <div
                            ref={(element) => {
                                panels.current[index] = element;
                            }}
                            role="region"
                            aria-label={`${names[index]} trial history`}
                            tabIndex={0}
                            className="relative overflow-y-auto [overflow-anchor:none] [scrollbar-width:thin]"
                            style={{ height: visible * rowHeight }}
                            onScroll={(event) => {
                                const top = Math.max(0, event.currentTarget.scrollTop);
                                const other = panels.current[1 - index];
                                if (other && other.scrollTop !== top) other.scrollTop = top;
                                setScroll(top);
                            }}
                        >
                            <div
                                className="relative overflow-clip"
                                style={{ height: visible * rowHeight + Math.max(0, count - visible) * stride }}
                            >
                                <div
                                    aria-hidden="true"
                                    className={`${columns} pointer-events-none sticky top-0`}
                                    style={{ height: visible * rowHeight }}
                                >
                                    <span className="col-start-2 h-full justify-self-center border-l-2 border-dotted border-ink-2" />
                                </div>
                                {rows.map((trial, i) => {
                                    const { number, mean } = trial;
                                    const { half, rejects } = trial.intervals[index];
                                    return (
                                        <button
                                            type="button"
                                            key={number}
                                            aria-label={`Trial ${number}, ${names[index]}, 95% CI ${decimal(mean - half)} to ${decimal(mean + half)} ${unit}, ${decision(rejects)}`}
                                            aria-haspopup="dialog"
                                            onPointerEnter={() => setSelected(number)}
                                            onFocus={() => setSelected(number)}
                                            onClick={() => setDetails(trial)}
                                            style={{
                                                top: first * stride + (start + i - first) * rowHeight,
                                                height: rowHeight,
                                            }}
                                            className={`${columns} absolute inset-x-0 w-full cursor-pointer rounded-sm text-xs focus-visible:-outline-offset-2 ${number === active ? 'bg-ink/10' : ''} ${rejects ? 'text-red' : 'text-series-1'}`}
                                        >
                                            <span className="text-left text-ink-2 tabular-nums">
                                                {number.toLocaleString('en-US')}
                                            </span>
                                            <span className="relative mx-1 h-full">
                                                <span
                                                    className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-current"
                                                    style={{
                                                        left: `${position(mean - half)}%`,
                                                        right: `${100 - position(mean + half)}%`,
                                                    }}
                                                />
                                                <span
                                                    className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
                                                    style={{ left: `${position(mean)}%` }}
                                                />
                                            </span>
                                            <span
                                                className={`text-right whitespace-nowrap ${rejects ? 'font-semibold' : 'text-ink'}`}
                                            >
                                                {decision(rejects)}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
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
