import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { todayISO } from '../domain/dates';
import { formatEuros } from '../domain/money';
import type { HouseDocument } from '../domain/types';
import { MAX_DOCUMENT_BYTES, type DocumentMeta } from '../data/store';
import { useHouse } from '../house';
import { BackTitle, Field } from './bits';
import { fmtLong, fmtShort } from './format';

export const DOC_CATEGORIES: Record<string, string> = {
  impots: 'Impôts et taxes',
  assurance: 'Assurance',
  factures: 'Factures',
  contrats: 'Contrats et devis',
  notaire: 'Notaire, propriété',
  diagnostics: 'Diagnostics, plans',
  autre: 'Autre',
};

/** Opens a document in a new tab. The tab is opened first so phones don't block it. */
export function useOpenDocument() {
  const h = useHouse();
  return async (doc: HouseDocument) => {
    const tab = window.open('', '_blank');
    try {
      const url = await h.store.documentUrl(doc);
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (e) {
      tab?.close();
      window.alert(`Impossible d’ouvrir le papier : ${e instanceof Error ? e.message : String(e)}`);
    }
  };
}

export function Documents() {
  const h = useHouse();
  const open = useOpenDocument();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const docs = h.documents
    .filter((d) => !q || `${d.title} ${d.note} ${d.file_name} ${DOC_CATEGORIES[d.category] ?? ''} ${d.doc_date.slice(0, 4)}`.toLowerCase().includes(q))
    .sort((a, b) => b.doc_date.localeCompare(a.doc_date));
  const categories = Object.keys(DOC_CATEGORIES).filter((c) => docs.some((d) => (DOC_CATEGORIES[d.category] ? d.category : 'autre') === c));

  return (
    <div className="page">
      <h1>Papiers</h1>
      <p className="hint">
        {h.isManager
          ? 'L’espace des gestionnaires : taxe foncière, assurance, factures, contrats… Un papier marqué « partagé » est visible par tous.'
          : 'Les papiers que les gestionnaires ont partagés avec la famille.'}
      </p>
      {h.isManager && <Link className="button big" to="/papier/nouveau">Ajouter un papier</Link>}
      {h.documents.length > 4 && (
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher : assurance, 2025, EDF…" aria-label="Chercher un papier" />
      )}
      {docs.length === 0 && <p className="muted">{q ? 'Aucun papier ne correspond.' : 'Aucun papier pour l’instant.'}</p>}
      {categories.map((c) => (
        <section key={c} className="card">
          <h2>{DOC_CATEGORIES[c]}</h2>
          <ul className="plain rows">
            {docs.filter((d) => (DOC_CATEGORIES[d.category] ? d.category : 'autre') === c).map((d) => (
              <li key={d.id} className="spread">
                <button className="row-link" onClick={() => void open(d)}>
                  <strong>{d.title}</strong>
                  <span className="muted small block">
                    {fmtLong(d.doc_date)}{d.visibility === 'tous' && h.isManager ? ' · partagé avec tous' : ''}{d.note && ` · ${d.note}`}
                  </span>
                </button>
                {h.isManager && <Link className="muted small" to={`/papier/${d.id}`}>Modifier</Link>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function DocumentForm() {
  const h = useHouse();
  const nav = useNavigate();
  const open = useOpenDocument();
  const { id } = useParams();
  const existing = h.documents.find((d) => d.id === id);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [category, setCategory] = useState(existing?.category ?? 'factures');
  const [docDate, setDocDate] = useState(existing?.doc_date ?? todayISO());
  const [note, setNote] = useState(existing?.note ?? '');
  const [shared, setShared] = useState(existing?.visibility === 'tous');
  const [expenseId, setExpenseId] = useState(existing?.expense_id ?? '');
  const [busy, setBusy] = useState(false);

  if (!h.isManager) return <div className="page"><BackTitle>Papiers</BackTitle><p>Réservé aux gestionnaires.</p></div>;
  if (id && !existing) return <div className="page"><BackTitle>Papier introuvable</BackTitle></div>;

  const tooBig = file !== null && file.size > MAX_DOCUMENT_BYTES;
  const valid = title.trim() && (existing || (file && !tooBig));
  const expenses = [...h.expenses].sort((a, b) => b.spent_on.localeCompare(a.spent_on)).slice(0, 60);

  const pick = (f: File | null) => {
    setFile(f);
    if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid || busy) return;
    const meta: DocumentMeta = {
      title: title.trim(), category, doc_date: docDate, note: note.trim(),
      visibility: shared ? 'tous' : 'gestionnaires', expense_id: expenseId || null,
    };
    setBusy(true);
    const ok = await h.act(() => (existing ? h.store.updateDocument(existing.id, meta) : h.store.addDocument(meta, file!)));
    setBusy(false);
    if (ok) nav('/papiers');
  };

  const remove = async () => {
    if (existing && window.confirm(`Supprimer « ${existing.title} » et son fichier ?`) && await h.act(() => h.store.deleteDocument(existing))) nav('/papiers');
  };

  return (
    <form className="page" onSubmit={submit}>
      <BackTitle>{existing ? 'Modifier le papier' : 'Ajouter un papier'}</BackTitle>

      {existing ? (
        <div className="info spread">
          <span>Fichier : {existing.file_name}</span>
          <button type="button" className="small-button" onClick={() => void open(existing)}>Ouvrir</button>
        </div>
      ) : (
        <Field label="Le fichier" hint="PDF ou photo, 20 Mo au plus. Sur le téléphone, on peut aussi photographier le papier.">
          <input type="file" required accept="application/pdf,image/*,.doc,.docx,.xls,.xlsx,.odt,.ods" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        </Field>
      )}
      {tooBig && <p className="error">Ce fichier dépasse 20 Mo.</p>}

      <Field label="Nom du papier"><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Taxe foncière 2026, facture du couvreur…" /></Field>
      <div className="two">
        <Field label="Catégorie">
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.entries(DOC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Date du papier"><input type="date" required value={docDate} onChange={(e) => setDocDate(e.target.value)} /></Field>
      </div>
      <Field label="Une note (facultatif)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="N° de contrat, échéance…" /></Field>
      <Field label="Dépense liée (facultatif)" hint="Pour retrouver la facture depuis la dépense.">
        <select value={expenseId} onChange={(e) => setExpenseId(e.target.value)}>
          <option value="">Aucune</option>
          {expenses.map((e) => <option key={e.id} value={e.id}>{fmtShort(e.spent_on)} · {e.label} · {formatEuros(e.amount_cents)}</option>)}
        </select>
      </Field>
      <label className="check">
        <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
        Partager avec toute la famille (sinon, seuls les gestionnaires le voient)
      </label>

      <button className="big" type="submit" disabled={!valid || busy}>{busy ? 'Envoi…' : 'Enregistrer'}</button>
      {existing && <button type="button" className="danger" onClick={remove}>Supprimer ce papier</button>}
    </form>
  );
}

/** Papers attached to an expense, for the expense screen. */
export function LinkedDocuments({ expenseId }: { expenseId: string }) {
  const h = useHouse();
  const open = useOpenDocument();
  const docs = h.documents.filter((d) => d.expense_id === expenseId);
  if (docs.length === 0) return null;
  return (
    <div className="info">
      <strong>Papiers liés</strong>
      <ul className="plain">
        {docs.map((d) => <li key={d.id}><button type="button" className="link" onClick={() => void open(d)}>{d.title}</button></li>)}
      </ul>
    </div>
  );
}
