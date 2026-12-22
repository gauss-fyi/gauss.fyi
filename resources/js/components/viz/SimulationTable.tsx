interface Props {
    rows: [label: string, theory: string, simulation: string | null][];
    onSimulate: () => void;
}

export function SimulationTable({ rows, onSimulate }: Props) {
    return (
        <>
            <table className="w-full text-right text-sm tabular-nums">
                <thead>
                    <tr className="text-ink">
                        <th scope="col" className="text-left">
                            Quantity
                        </th>
                        <th scope="col">Theory</th>
                        <th scope="col">Simulation</th>
                    </tr>
                </thead>
                <tbody aria-live="polite">
                    {rows.map(([label, expected, observed]) => (
                        <tr key={label} className="border-t border-rule">
                            <th scope="row" className="py-1 text-left font-normal">
                                {label}
                            </th>
                            <td className="font-mono">{expected}</td>
                            <td className="font-mono">{observed ?? '—'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <button type="button" className="btn btn-primary self-center" onClick={onSimulate}>
                {rows.some(([, , observed]) => observed !== null) ? 'Simulate again' : 'Simulate 1,000'}
            </button>
        </>
    );
}
