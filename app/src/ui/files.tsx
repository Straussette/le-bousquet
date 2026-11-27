import { useRef } from 'react';
import { MAX_DOCUMENT_BYTES } from '../data/store';
import type { ExpenseFile } from '../domain/types';
import { useHouse } from '../house';
import { ask, tell } from './dialog';

/** Opens a file in a new tab. The tab is opened before the link is fetched so phones don't block it. */
export async function openInNewTab(getUrl: () => Promise<string>) {
  const tab = window.open('', '_blank');
  try {
    const url = await getUrl();
    if (tab) tab.location.href = url;
    else {
      // Pop-ups refused: a plain link click, which never navigates the app itself away.
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  } catch (e) {
    tab?.close();
    void tell(`Impossible d’ouvrir le fichier : ${e instanceof Error ? e.message : String(e)}`);
  }
}

const ACCEPT = 'application/pdf,image/*,.doc,.docx,.xls,.xlsx,.odt,.ods';

export function tooBig(files: File[]): File | undefined {
  return files.find((f) => f.size > MAX_DOCUMENT_BYTES);
}

/**
 * Receipts of an expense. For a saved expense, files are uploaded right away;
 * for a new one, they wait in `pending` until the expense is saved.
 */
export function ExpenseFiles({ expenseId, editable, pending, setPending }: {
  expenseId?: string;
  editable: boolean;
  pending?: File[];
  setPending?: (f: File[]) => void;
}) {
  const h = useHouse();
  const input = useRef<HTMLInputElement>(null);
  const saved = expenseId ? h.files.filter((f) => f.expense_id === expenseId) : [];
  if (!editable && saved.length === 0) return null;

  const add = async (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (input.current) input.current.value = '';
    if (!files.length) return;
    const big = tooBig(files);
    if (big) {
      void tell(`« ${big.name} » dépasse 20 Mo.`);
      return;
    }
    if (expenseId) {
      await h.act(async () => {
        for (const f of files) await h.store.addExpenseFile(expenseId, f);
      });
    } else setPending?.([...(pending ?? []), ...files]);
  };
  const remove = async (f: ExpenseFile) => {
    if (await ask(`Retirer « ${f.file_name} » ?`)) void h.act(() => h.store.deleteExpenseFile(f));
  };

  return (
    <div className="field">
      <span className="label">Justificatifs</span>
      {saved.length + (pending?.length ?? 0) === 0 && <span className="hint">Ticket, facture, contrat d’abonnement… (photo ou PDF)</span>}
      <ul className="plain">
        {saved.map((f) => (
          <li key={f.id} className="spread">
            <button type="button" className="link file-link" onClick={() => void openInNewTab(() => h.store.expenseFileUrl(f))}>📎 {f.file_name}</button>
            {editable && <button type="button" className="link" aria-label={`Retirer ${f.file_name}`} onClick={() => remove(f)}>✕</button>}
          </li>
        ))}
        {pending?.map((f, i) => (
          <li key={`${f.name}-${i}`} className="spread">
            <span>📎 {f.name} <span className="muted small">(envoyé à l’enregistrement)</span></span>
            <button type="button" className="link" aria-label={`Retirer ${f.name}`} onClick={() => setPending?.(pending.filter((_, j) => j !== i))}>✕</button>
          </li>
        ))}
      </ul>
      {editable && (
        <>
          <input ref={input} type="file" multiple accept={ACCEPT} hidden onChange={(e) => void add(e.target.files)} aria-label="Ajouter un justificatif" />
          <button type="button" className="secondary" onClick={() => input.current?.click()}>Joindre un fichier</button>
        </>
      )}
    </div>
  );
}
