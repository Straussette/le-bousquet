// In-page dialogs. Browser alert/confirm/prompt are blocked in some frames (and look out of place
// on phones), so the app draws its own: a message, and one or two big buttons.

function open(message: string, buttons: { label: string; value: boolean; kind?: 'danger' | 'secondary' }[]): Promise<boolean> {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.className = 'dialog-back';
    const box = document.createElement('div');
    box.className = 'dialog';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const text = document.createElement('p');
    text.className = 'pre dialog-text';
    text.textContent = message;
    const row = document.createElement('div');
    row.className = 'row-buttons';
    const previous = document.activeElement as HTMLElement | null;
    const close = (v: boolean) => {
      document.removeEventListener('keydown', onKey);
      back.remove();
      previous?.focus?.();
      resolve(v);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false);
    };
    for (const b of buttons) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = b.label;
      if (b.kind) el.className = b.kind;
      el.addEventListener('click', () => close(b.value));
      row.appendChild(el);
    }
    box.append(text, row);
    back.appendChild(box);
    back.addEventListener('click', (e) => {
      if (e.target === back) close(false);
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(back);
    (row.lastElementChild as HTMLElement | null)?.focus();
  });
}

/** Asks for confirmation; resolves true if the person confirms. */
export function ask(message: string, confirmLabel = 'Oui', danger = false): Promise<boolean> {
  return open(message, [
    { label: 'Annuler', value: false, kind: 'secondary' },
    { label: confirmLabel, value: true, kind: danger ? 'danger' : undefined },
  ]);
}

/** Shows a message with an OK button. */
export async function tell(message: string): Promise<void> {
  await open(message, [{ label: 'OK', value: true }]);
}
