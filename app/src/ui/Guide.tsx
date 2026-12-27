import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from 'react';
import { Link } from 'react-router-dom';
import { directionLinks, mapEmbedUrl, parseLocation } from '../domain/places';
import { guideSections, INFO_CATEGORIES, RECO_CATEGORIES, INFO_SECTIONS, sectionIdOf, type GuideSection } from '../domain/guide';
import type { GuideItem, PublicGuide } from '../domain/types';
import type { Store } from '../data/store';
import { linkify, telHref } from '../domain/text';
import { useHouse } from '../house';
import { BackTitle, Field } from './bits';
import { ask, tell } from './dialog';
import { HikesContent, useHikes } from './Hikes';

export { INFO_CATEGORIES, RECO_CATEGORIES };

export function guideUrl(token: string): string {
  return `${window.location.origin}${window.location.pathname}#/livret/${token}`;
}

/** Text with tappable links and phone numbers, keeping line breaks. */
function RichText({ text }: { text: string }) {
  return (
    <p className="pre">
      {linkify(text).map((p, i) => p.kind === 'text' ? p.text
        : <a key={i} href={p.href} {...(p.kind === 'url' ? { target: '_blank', rel: 'noreferrer' } : {})}>{p.text}</a>)}
    </p>
  );
}

/** What the family view adds: family-only entries, who added what, editing and adding in place. */
export interface FamilyView {
  memberName: (id: string | null) => string;
  onEdit: (item: GuideItem) => void;
  onAdd: (kind: GuideItem['kind'], category: string) => void;
  open: string[];
  setOpen: Dispatch<SetStateAction<string[]>>;
}

/** A folding section: closed, it shows its title and how many entries it holds. */
function Fold({ id, title, summary, count, open, onToggle, children }: {
  id: string; title: string; summary?: string; count?: number; open: boolean;
  onToggle: (id: string, open: boolean) => void; children: ReactNode;
}) {
  return (
    <details className="card fold" open={open} onToggle={(e) => onToggle(id, e.currentTarget.open)} data-section={id}>
      <summary>
        <span className="fold-title">{title}{summary && <span className="muted small block">{summary}</span>}</span>
        {count !== undefined && count > 0 && <span className="fold-count" aria-label={`${count} entrées`}>{count}</span>}
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

/** The guide as a guest sees it, or, with `family`, the members' page "La maison". */
export function GuideView({ guide, family, hikesHref }: { guide: PublicGuide; family?: FamilyView; hikesHref?: string }) {
  const point = guide.latitude !== null && guide.longitude !== null ? { lat: guide.latitude, lon: guide.longitude } : null;
  const links = directionLinks(point, guide.address);
  const hasAccess = !!(point || guide.address || guide.access);
  const sections = guideSections(guide.items, [...(hasAccess ? ['venir'] : []), ...(family ? INFO_SECTIONS.map((s) => s.id) : [])]);
  const [ownOpen, setOwnOpen] = useState<string[]>([]);
  const open = family?.open ?? ownOpen;
  const setOpen = family?.setOpen ?? setOwnOpen;
  const toggle = (id: string, isOpen: boolean) =>
    setOpen((prev) => isOpen ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id));
  const allIds = sections.map((s) => s.id).join(' ');

  // Printing shows everything, folded or not.
  useEffect(() => {
    const unfold = () => {
      // Open the DOM right away: the print layout is computed before React renders again.
      document.querySelectorAll<HTMLDetailsElement>('details.fold').forEach((d) => { d.open = true; });
      setOpen(allIds.split(' '));
    };
    window.addEventListener('beforeprint', unfold);
    return () => window.removeEventListener('beforeprint', unfold);
  }, [allIds, setOpen]);

  const render = (s: GuideSection) => {
    const isOpen = open.includes(s.id);
    const summary = s.id === 'dedans' ? s.groups.map((g) => g.label).join(' · ') : undefined;
    return (
      <Fold key={s.id} id={s.id} title={s.label} summary={summary} count={s.count} open={isOpen} onToggle={toggle}>
        {s.id === 'venir' && hasAccess && (
          <div className="guide-group">
            {point && isOpen && <iframe className="map" title="Plan d’accès" src={mapEmbedUrl(point)} loading="lazy" />}
            {guide.address && <p><strong>{guide.address}</strong></p>}
            {links && (
              <div className="row-buttons no-print">
                <a className="button" href={links.google} target="_blank" rel="noreferrer">Google Maps</a>
                <a className="button secondary" href={links.apple} target="_blank" rel="noreferrer">Plans (iPhone)</a>
                <a className="button secondary" href={links.waze} target="_blank" rel="noreferrer">Waze</a>
              </div>
            )}
            {point && <p className="hint">GPS : {point.lat.toFixed(5)}, {point.lon.toFixed(5)}</p>}
            {guide.access && <RichText text={guide.access} />}
          </div>
        )}
        {s.groups.map((g) => (
          <div key={g.cat} className="guide-group">
            {(s.groups.length > 1 || g.label !== s.label) && s.kind === 'info' && <h3>{g.label}</h3>}
            {g.cat === 'depart'
              ? <ul className="plain checklist">{g.items.map((i) => (
                  <li key={i.id} className="guide-entry"><label className="check"><input type="checkbox" />
                    <span><strong className={i.important ? 'important-text' : ''}>{i.title}</strong>{i.body && <RichText text={i.body} />}</span></label>
                    {family && <EntryFooter item={i} family={family} />}</li>
                ))}</ul>
              : g.items.map((i) => <GuideEntry key={i.id} item={i} family={family} />)}
          </div>
        ))}
        {s.count === 0 && !(s.id === 'venir' && hasAccess) && <p className="muted">Rien pour l’instant.</p>}
        {family && (
          <button className="secondary small-button add-here no-print" onClick={() => family.onAdd(s.kind, s.kind === 'info' ? INFO_SECTIONS.find((x) => x.id === s.id)!.cats[0] : s.id.slice(5))}>
            {s.kind === 'info' ? 'Ajouter une info ici' : 'Ajouter un bon plan ici'}
          </button>
        )}
      </Fold>
    );
  };
  const infos = sections.filter((s) => s.kind === 'info');
  const recos = sections.filter((s) => s.kind === 'reco');

  return (
    <div className="guide">
      {family ? (
        <header>
          <h1>La maison</h1>
          <p className="hint">Touchez une rubrique pour l’ouvrir. Ce qui est marqué « Famille » n’est jamais montré aux invités.</p>
        </header>
      ) : (
        <header className="guide-head">
          <img src="maison.svg" alt="" className="logo" />
          <h1>Bienvenue au Bousquet</h1>
          {guide.intro && <RichText text={guide.intro} />}
          <p className="hint no-print">Touchez une rubrique pour l’ouvrir.</p>
        </header>
      )}
      {hikesHref && (
        <a className="card house-card no-print" href={hikesHref}>
          <strong>Balades</strong>
          <span className="muted">La carte des boucles à pied au départ du Bousquet</span>
        </a>
      )}
      {infos.length > 0 && <h2 className="fold-heading">Infos pratiques</h2>}
      {infos.map(render)}
      {(recos.length > 0 || family) && <h2 className="fold-heading">{family ? 'Bons plans' : 'Nos recommandations'}</h2>}
      {recos.map(render)}
      {family && recos.length === 0 && <p className="muted">Pas encore de bon plan : ajoutez le premier !</p>}
      {!family && <p className="hint center no-print">Bon séjour !{!import.meta.env.VITE_EMBEDDED && <> <button className="link" onClick={() => window.print()}>Imprimer ce livret</button></>}</p>}
    </div>
  );
}

function GuideEntry({ item, family }: { item: GuideItem; family?: FamilyView }) {
  const tel = item.phone ? telHref(item.phone) : null;
  const way = item.address ? directionLinks(null, item.address) : null;
  return (
    <div className={`guide-entry ${item.important ? 'important' : ''}`} id={`entry-${item.id}`}>
      <strong>{item.important && '⚠️ '}{item.title}</strong>
      {item.body && <RichText text={item.body} />}
      {item.address && <p className="small">{item.address}</p>}
      {(tel || way || item.url) && (
        <div className="entry-links">
          {tel && <a className="button small-button" href={tel}>Appeler {item.phone}</a>}
          {way && <a className="button small-button secondary" href={way.google} target="_blank" rel="noreferrer">Itinéraire</a>}
          {item.url && <a className="button small-button secondary" href={item.url} target="_blank" rel="noreferrer">Site</a>}
        </div>
      )}
      {family && <EntryFooter item={item} family={family} />}
    </div>
  );
}

function EntryFooter({ item, family }: { item: GuideItem; family: FamilyView }) {
  return (
    <p className="entry-footer muted small">
      {item.family_only && <span className="tag">Famille</span>}
      {item.created_by && <span>Ajouté par {family.memberName(item.created_by)}</span>}
      <button className="link" onClick={() => family.onEdit(item)} aria-label={`Modifier ${item.title}`}>Modifier</button>
    </p>
  );
}

type Editing = { item: GuideItem } | { kind: GuideItem['kind']; category: string };

/**
 * "La maison": the guide for members, in folding sections, with family-only entries.
 * Everyone can add and correct; after a change the page comes back where it was, the section open.
 */
export function HouseInfo() {
  const h = useHouse();
  const { share_token: _t, ...settings } = h.guide.settings;
  const [edit, setEdit] = useState<Editing | null>(null);
  const [open, setOpen] = useState<string[]>([]);
  const scroll = useRef(0);
  const back = useRef(false);

  const start = (e: Editing) => {
    scroll.current = window.scrollY;
    setEdit(e);
    window.scrollTo(0, 0);
  };
  const done = (saved?: { kind: GuideItem['kind']; category: string }) => {
    if (saved) {
      const id = sectionIdOf(saved.kind, saved.category);
      setOpen((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
    back.current = true;
    setEdit(null);
  };
  useLayoutEffect(() => {
    if (!edit && back.current) {
      back.current = false;
      window.scrollTo(0, scroll.current);
    }
  }, [edit]);

  if (edit) {
    const kind = 'item' in edit ? edit.item.kind : edit.kind;
    const count = h.guide.items.filter((i) => i.kind === kind).length;
    return (
      <div className="page">
        <BackTitle>{'item' in edit ? 'Modifier' : kind === 'reco' ? 'Nouveau bon plan' : 'Nouvelle info'}</BackTitle>
        <ItemForm item={'item' in edit ? edit.item : null} kind={kind} category={'item' in edit ? undefined : edit.category} count={count} onDone={done} />
      </div>
    );
  }
  return (
    <div className="page">
      <GuideView guide={{ ...settings, items: h.guide.items }} family={{
        memberName: h.memberName, open, setOpen,
        onEdit: (item) => start({ item }),
        onAdd: (kind, category) => start({ kind, category }),
      }} />
      <div className="actions">
        <button className="big" onClick={() => start({ kind: 'reco', category: 'manger' })}>Ajouter un bon plan</button>
        <button className="big secondary" onClick={() => start({ kind: 'info', category: 'piece_de_vie' })}>Ajouter une info pratique</button>
      </div>
      <Link className="card house-card" to="/livret">
        <strong>Pour les invités</strong>
        <span className="muted">Le livret d’accueil : ces infos sur une page à envoyer aux locataires et aux amis, sans ce qui est « Famille ».</span>
      </Link>
    </div>
  );
}

/** Route for guests: loads the guide with the secret token, no account needed. */
export function PublicGuidePage({ store, token }: { store: Store; token: string }) {
  const [guide, setGuide] = useState<PublicGuide | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const hikes = useHikes(store, token);
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onHash = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => {
    document.title = 'Bienvenue au Bousquet';
    store.publicGuide(token).then(setGuide, () => setError(true));
  }, [store, token]);
  if (error) return <div className="center-page"><p>Le livret n’a pas pu être chargé. Vérifiez la connexion et réessayez.</p></div>;
  if (guide === undefined) return <div className="center-page"><p>Chargement…</p></div>;
  if (guide === null) return <div className="center-page"><h1>Le Bousquet</h1><p>Ce lien n’est plus valable. Demandez le nouveau à la personne qui vous reçoit.</p></div>;
  const home = `#/livret/${token}`;
  if (hash.endsWith('/balades')) {
    return (
      <main className="page">
        <div className="back-title"><a className="button secondary small-button" href={home}>‹ Le livret</a><h1>Balades</h1></div>
        <HikesContent data={hikes} />
      </main>
    );
  }
  return <main><GuideView guide={guide} hikesHref={hikes?.hikes.length ? `${home}/balades` : undefined} /></main>;
}

/** Members: write the guide and manage its link. */
export function GuideEditor() {
  const h = useHouse();
  const { settings, items } = h.guide;
  const [preview, setPreview] = useState(false);
  const hikes = useHikes(h.store);

  if (preview) {
    const { share_token: _t, ...rest } = settings;
    return (
      <div className="page">
        <div className="info spread no-print"><span>Aperçu, tel que les invités le voient</span><button className="small-button" onClick={() => setPreview(false)}>Revenir</button></div>
        <GuideView guide={{ ...rest, items: items.filter((i) => !i.family_only) }} hikesHref={hikes?.hikes.length ? '#/balades' : undefined} />
      </div>
    );
  }

  return (
    <div className="page">
      <BackTitle>Livret d’accueil</BackTitle>
      <p className="hint">Pour les invités sans compte : le plan, les infos pratiques et vos recommandations, sur une page à part.</p>
      <button className="secondary" onClick={() => setPreview(true)}>Voir comme un invité</button>

      <ShareCard />
      <SettingsCard />

      <section className="card">
        <h2>Infos pratiques et recommandations</h2>
        <p className="muted">Elles se rédigent dans « La maison », pour toute la famille. Les invités voient tout, sauf ce qui est marqué « Famille seulement ».</p>
        <Link className="button secondary" to="/maison">Ouvrir La maison</Link>
      </section>
    </div>
  );
}

function ShareCard() {
  const h = useHouse();
  const token = h.guide.settings.share_token;
  const [copied, setCopied] = useState(false);
  const url = token ? guideUrl(token) : null;

  const share = async () => {
    if (!url) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Bienvenue au Bousquet', url });
        return;
      } catch {
        // Cancelled: copy instead.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      void tell(`Copiez ce lien :\n${url}`);
    }
  };

  return (
    <section className="card">
      <h2>Lien pour les invités</h2>
      {url ? (
        <>
          <input readOnly value={url} aria-label="Lien du livret" onFocus={(e) => e.target.select()} />
          <div className="row-buttons">
            <button onClick={() => void share()}>{copied ? 'Lien copié' : 'Envoyer le lien'}</button>
            {h.isManager && <button className="secondary" onClick={async () => {
              if (await ask('L’ancien lien ne marchera plus. Continuer ?')) void h.act(() => h.store.setGuideLink(true));
            }}>Nouveau lien</button>}
            {h.isManager && <button className="secondary" onClick={async () => {
              if (await ask('Plus personne ne pourra ouvrir le livret sans compte. Continuer ?')) void h.act(() => h.store.setGuideLink(false));
            }}>Couper le lien</button>}
          </div>
        </>
      ) : h.isManager ? (
        <><p className="muted">Le livret n’est pas partagé.</p><button onClick={() => void h.act(() => h.store.setGuideLink(true))}>Créer le lien</button></>
      ) : <p className="muted">Le livret n’est pas partagé : demandez à un gestionnaire de créer le lien.</p>}
    </section>
  );
}

function SettingsCard() {
  const h = useHouse();
  const s = h.guide.settings;
  const [intro, setIntro] = useState(s.intro);
  const [address, setAddress] = useState(s.address);
  const [place, setPlace] = useState(s.latitude !== null && s.longitude !== null ? `${s.latitude}, ${s.longitude}` : '');
  const [access, setAccess] = useState(s.access);
  const point = parseLocation(place);
  const placeBad = place.trim() !== '' && !point;

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (placeBad) return;
    await h.act(() => h.store.saveGuideSettings({
      intro: intro.trim(), address: address.trim(), latitude: point?.lat ?? null, longitude: point?.lon ?? null, access: access.trim(),
    }));
  };

  return (
    <form className="card" onSubmit={submit}>
      <h2>Accueil et accès</h2>
      <Field label="Mot d’accueil"><textarea rows={3} value={intro} onChange={(e) => setIntro(e.target.value)} placeholder="Bienvenue au Bousquet !" /></Field>
      <Field label="Adresse"><input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Le Bousquet, commune, Corrèze" /></Field>
      <Field label="Position sur la carte" hint="Dans Google Maps, appuyez longuement sur la maison : les coordonnées s’affichent en haut, copiez-les ici (ou collez le lien long de la page).">
        <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="45.2341, 2.0812" />
      </Field>
      {placeBad && <p className="error">Position non reconnue. Les liens courts « maps.app.goo.gl » ne contiennent pas les coordonnées : copiez plutôt les chiffres.</p>}
      {point && <iframe className="map" title="Aperçu de la position" src={mapEmbedUrl(point)} loading="lazy" />}
      <Field label="Comment arriver"><textarea rows={4} value={access} onChange={(e) => setAccess(e.target.value)} placeholder="Après le panneau du hameau, prendre le chemin à gauche…" /></Field>
      <button type="submit" disabled={placeBad}>Enregistrer</button>
    </form>
  );
}

export function ItemForm({ item, kind, category: preset, count, onDone }: {
  item: GuideItem | null; kind: GuideItem['kind']; category?: string; count: number;
  onDone: (saved?: { kind: GuideItem['kind']; category: string }) => void;
}) {
  const h = useHouse();
  const cats = kind === 'info' ? INFO_CATEGORIES : RECO_CATEGORIES;
  const [title, setTitle] = useState(item?.title ?? '');
  const [category, setCategory] = useState(item?.category ?? (preset && cats[preset] ? preset : Object.keys(cats)[0]));
  const [body, setBody] = useState(item?.body ?? '');
  const [url, setUrl] = useState(item?.url ?? '');
  const [important, setImportant] = useState(item?.important ?? false);
  const [familyOnly, setFamilyOnly] = useState(item?.family_only ?? false);
  const [phone, setPhone] = useState(item?.phone ?? '');
  const [address, setAddress] = useState(item?.address ?? '');
  const withContact = kind === 'reco' || category === 'contacts' || category === 'urgences';
  const urlBad = url.trim() !== '' && !/^https?:\/\/\S+$/i.test(url.trim());

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!title.trim() || urlBad) return;
    const ok = await h.act(() => h.store.saveGuideItem({
      id: item?.id, kind, category, title: title.trim(), body: body.trim(), url: url.trim(), position: item?.position ?? count + 1, important,
      family_only: familyOnly, phone: withContact ? phone.trim() : '', address: withContact ? address.trim() : '',
    }));
    if (ok) onDone({ kind, category });
  };
  const remove = async () => {
    if (item && await ask(`Supprimer « ${item.title} » ?`) && await h.act(() => h.store.deleteGuideItem(item.id))) onDone();
  };

  return (
    <form className="sub" onSubmit={submit}>
      <Field label="Titre"><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'info' ? 'Wi-Fi, chauffage…' : 'Nom du lieu'} /></Field>
      <Field label="Rubrique">
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {Object.entries(cats).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label={kind === 'info' ? 'Explication' : 'Pourquoi on aime'}><textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
      {withContact && (
        <>
          <Field label="Téléphone (facultatif)"><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05 55 …" /></Field>
          <Field label="Adresse (facultatif)" hint="Avec la commune : un bouton « Itinéraire » s’affiche."><input value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
        </>
      )}
      <Field label="Lien (facultatif)" hint="Site, page Google Maps, horaires…"><input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" /></Field>
      {urlBad && <p className="error">Le lien doit commencer par https://</p>}
      <label className="check"><input type="checkbox" checked={important} onChange={(e) => setImportant(e.target.checked)} />
        Important (mis en évidence)</label>
      <label className="check"><input type="checkbox" checked={familyOnly} onChange={(e) => setFamilyOnly(e.target.checked)} />
        Famille seulement : jamais montré aux invités du livret</label>
      {kind === 'info' && category === 'depart' && <p className="hint">« Avant de partir » s’affiche en liste à cocher : une consigne par entrée.</p>}
      <div className="row-buttons">
        <button type="submit" disabled={!title.trim() || urlBad}>Enregistrer</button>
        <button type="button" className="secondary" onClick={() => onDone()}>Annuler</button>
        {item && <button type="button" className="danger" onClick={remove}>Supprimer</button>}
      </div>
    </form>
  );
}

