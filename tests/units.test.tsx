import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vite-plus/test';

import { UnitSwitch } from '../resources/js/components/controls/UnitSwitch';
import { InlineProse } from '../resources/js/components/concept/Prose';
import { critterOf } from '../resources/js/lib/spread';
import { displayAxis, measurement, temperature, unitSlot, unitText } from '../resources/js/lib/units';

vi.mock('@inertiajs/react', () => ({ usePage: () => ({ props: { topics: [] } }) }));

test('display values round-trip without rounding the original sample', () => {
    for (const unit of ['km', 'cm', 'mm', 'kg', 'cm/min', 'hours']) {
        const display = measurement('us', unit);
        expect(display.source(display.value(3.625))).toBeCloseTo(3.625, 12);
        expect(measurement('metric', unit).value(3.625)).toBe(3.625);
    }
    expect(measurement('us', 'km').format(1.609344)).toBe('1 mi');
    expect(measurement('us', 'km²').format(1.609344 ** 2)).toBe('1 mi²');
    expect(measurement('us', 'cm/min').format(2.54)).toBe('1 in/min');
    expect(measurement('us', 'mm').format(25.4)).toBe('1 in');
    expect(measurement('us', 'kg').format(0.45359237)).toBe('1 lb');
});

test('draggable axes convert their bounds and steps together', () => {
    const original = critterOf('cats', 'weight');
    const axis = displayAxis('us', original);
    expect(axis.unit).toBe('lb');
    expect(axis.domain[1]).toBeCloseTo(7.5 / 0.45359237);
    expect(measurement('us', 'kg').source(axis.domain[0] + axis.step)).toBeCloseTo(2.6);
    expect(displayAxis('metric', original)).toBe(original);
    expect(original.unit).toBe('kg');
});

test('temperature differences are scaled without shifting the zero point', () => {
    expect(temperature('metric').source(0)).toBe(32);
    expect(unitSlot(50, ' °F', 'metric')).toBe(10);
    expect(temperature('metric').difference(18)).toBe(10);
    expect(unitText('50 °F', 'metric')).toBe('10 °C');
});

test('lesson prose converts measurements, preserving unrelated words and scientific units', () => {
    expect(unitText('Several kilometers. 7 cm. 4 km².', 'us')).toBe('Several miles. 2.76 in. 1.54 mi².');
    const unchanged = 'Millimeters of mercury, millimeters of mercury, 15 mmHg, 3 arcseconds, comment.';
    expect(unitText(unchanged, 'us')).toBe(unchanged);
    expect(unitText('1,000 km', 'us')).toBe('621.37 mi');
    expect(unitText('163 cm in Italy', 'us')).toBe('64.17 inches in Italy');
    expect(unitText('7 cm', 'metric')).toBe('7 cm');
    expect(unitSlot('4.00', ' km', 'metric')).toBe('4.00');
});

test('the reader sees the same units for live slots and prose while the editor retains source units', () => {
    const props = { text: 'Mean {{height}} cm and **7 cm**. `7 cm`', slots: { height: 2.54 } };
    const html = renderToStaticMarkup(<InlineProse {...props} />);
    expect(html).toContain('Mean 1 in');
    expect(html).toContain('2.76 in');
    expect(html).toContain('7 cm');
    expect(renderToStaticMarkup(<InlineProse {...props} previewSlots />)).toContain('Mean 2.54 cm');
});

test('the switch names only the measurements that change on the page', () => {
    const labels = (units: string[]) =>
        renderToStaticMarkup(<UnitSwitch units={units} />)
            .replace(/<[^>]*>/g, ' ')
            .trim()
            .split(/ +/)
            .join(' ');
    expect(labels(['km'])).toBe('Miles Km');
    expect(labels(['kg', 'hours'])).toBe('Pounds kg');
    expect(labels(['cm', 'kg'])).toBe('in + lb cm + kg');
    expect(labels(['°F'])).toBe('°F °C');
    expect(labels(['hours'])).toBe('');
});
