export function percent(value: number) {
    if (value === 0 || value === 1) return value * 100 + '%';
    if (value < 0.0001) return '<0.01%';
    if (value > 0.9999) return '>99.99%';
    return (value * 100).toFixed(2) + '%';
}
