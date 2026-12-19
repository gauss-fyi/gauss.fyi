type Field = HTMLTextAreaElement | HTMLInputElement;
type Snapshot = ReturnType<typeof snapshot>;
type Edit = { before: Snapshot; after: Snapshot };
type History = { undo: Edit[]; redo: Edit[]; group?: string };

function snapshot(field: Field) {
    return {
        value: field.value,
        start: field.selectionStart!,
        end: field.selectionEnd!,
        direction: field.selectionDirection!,
    };
}

function editable(target: EventTarget | null): target is Field {
    return (
        (target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && target.type === 'text')) &&
        !target.readOnly &&
        !target.matches(':disabled')
    );
}

// Keep trailing spaces with the word just typed. Backspace traverses the same boundaries in reverse.
function continuesWord(type: string, last: Edit, { before, after }: Edit) {
    if (type === 'composition') return true;
    if (last.after.start !== before.start || before.start !== before.end) return false;
    if (type === 'insertText') {
        return !/\s/u.test(before.value.charAt(before.start - 1)) || /\s/u.test(after.value.charAt(after.start - 1));
    }
    if (last.before.start !== last.before.end) return false;
    if (type === 'deleteContentBackward') {
        return !/\s/u.test(before.value.charAt(after.start)) || /\s/u.test(last.before.value.charAt(before.start));
    }
    if (type === 'deleteContentForward') {
        const removed = last.before.value.length - before.value.length;
        return (
            !/\s/u.test(last.before.value.charAt(before.start + removed - 1)) ||
            /\s/u.test(before.value.charAt(before.start))
        );
    }
    return false;
}

function restore(field: Field, state: Snapshot) {
    field.setRangeText(state.value, 0, field.value.length, 'end');
    field.setSelectionRange(state.start, state.end, state.direction);
    // Notify the controlled field so previews, validation and the save action see the same text.
    field.dispatchEvent(new Event('input', { bubbles: true }));
}

export function insertSlot(field: HTMLTextAreaElement, token: string) {
    field.focus();
    field.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, inputType: 'insertReplacementText' }));
    field.setRangeText(token, field.selectionStart, field.selectionEnd, 'end');
    field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }));
}

// A callback ref on each editor keeps native beforeinput events (including paste and IME)
// scoped to that editor, with separate history for each field.
export function wordUndo(root: HTMLElement | null) {
    if (!root) return;
    const histories = new WeakMap<Field, History>();
    let pending: { field: Field; before: Snapshot } | undefined;

    function move(field: Field, redo: boolean) {
        pending = undefined;
        const history = histories.get(field);
        if (!history) return;
        history.group = undefined;
        const edit = (redo ? history.redo : history.undo).pop();
        if (!edit) return;
        if (field.value !== (redo ? edit.before : edit.after).value) {
            histories.delete(field);
            return;
        }
        (redo ? history.undo : history.redo).push(edit);
        restore(field, redo ? edit.after : edit.before);
    }

    const controller = new AbortController();
    const { signal } = controller;
    root.addEventListener(
        'keydown',
        (event) => {
            const field = event.target;
            if (
                !editable(field) ||
                event.defaultPrevented ||
                event.isComposing ||
                event.altKey ||
                !(event.ctrlKey || event.metaKey)
            )
                return;
            const key = event.key.toLowerCase();
            if (key !== 'z' && !(event.ctrlKey && key === 'y')) return;
            event.preventDefault();
            move(field, event.shiftKey || key === 'y');
        },
        { signal },
    );

    root.addEventListener(
        'beforeinput',
        (event) => {
            const field = event.target;
            if (!editable(field) || event.defaultPrevented) return;
            if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
                event.preventDefault();
                move(field, event.inputType === 'historyRedo');
            } else {
                const before = snapshot(field);
                pending = { field, before };
                if (
                    event.inputType === 'insertText' &&
                    event.data === '*' &&
                    event.cancelable &&
                    !event.isComposing &&
                    before.start !== before.end &&
                    field.dataset.markdown === 'true'
                ) {
                    // Double-click selections often include a trailing space. Keep it outside the emphasis.
                    const selected = before.value.slice(before.start, before.end);
                    const text = selected.trim();
                    if (!text) return;
                    event.preventDefault();
                    const start = before.start + selected.indexOf(text);
                    const end = start + text.length;
                    field.setRangeText('*' + text + '*', start, end);
                    field.setSelectionRange(start + 1, end + 1, before.direction);
                    field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }));
                }
            }
        },
        { signal },
    );

    root.addEventListener(
        'input',
        (event) => {
            if (!pending || event.target !== pending.field) return;
            const { field, before } = pending;
            pending = undefined;
            const after = snapshot(field);
            if (before.value === after.value) return;
            const history: History = histories.get(field) ?? { undo: [], redo: [] };
            const last = history.undo.at(-1);
            const type = event instanceof InputEvent ? (event.isComposing ? 'composition' : event.inputType) : '';
            const edit = { before, after };
            if (last && last.after.value !== before.value) history.undo.length = 0;
            if (
                last &&
                last.after.value === before.value &&
                history.group === type &&
                continuesWord(type, last, edit)
            ) {
                last.after = after;
            } else {
                history.undo.push(edit);
                if (history.undo.length > 200) history.undo.shift();
            }
            history.redo.length = 0;
            history.group = type;
            histories.set(field, history);
        },
        { signal },
    );

    function endGroup(event: Event) {
        if (!editable(event.target)) return;
        const history = histories.get(event.target);
        if (history) history.group = undefined;
    }
    for (const name of ['focusout', 'compositionstart', 'pointerdown'])
        root.addEventListener(name, endGroup, { signal });
    return () => controller.abort();
}
