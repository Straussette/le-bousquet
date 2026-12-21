import { useEffect, useState, type FormEvent } from 'react';
import { directionLinks, mapEmbedUrl, parseLocation } from '../domain/places';
import type { GuideItem, PublicGuide } from '../domain/types';
import type { Store } from '../data/store';
import { linkify, telHref } from '../domain/text';
import { useHouse } from '../house';
import { BackTitle, Field } from './bits';
import { ask, tell } from './dialog';

// Order of the guide; the last one also catches unknown categories.
export const INFO_CATEGORIES: Record<string, string> = {
  arrivee: 'Arrivée et clés',
  piece_de_vie: 'Pièce de vie et cuisine',
  maison: 'Dans la maison',
  chambres: 'Chambres',
  salles_eau: 'Salles de douche',
  dechets: 'Ordures et tri',
  exterieur: 'Cave, fournil et jardin',
  piscine: 'Piscine',
  depart: 'Avant de partir',
  contacts: 'Contacts utiles',
  urgences: 'Urgences',
  pratique: 'Pratique',
};
export const RECO_CATEGORIES: Record<string, string> = {
  manger: 'Où manger',
  marche: 'Marchés et courses',
  balade: 'Balades et points de vue',
  baignade: 'Baignade et activités',
  visite: 'À visiter',
  enfants: 'Avec les enfants',
  autre: 'Et aussi',
};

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

function groups(items: GuideItem[], kind: GuideItem['kind'], cats: Record<string, string>) {
  const list = items.filter((i) => i.kind === kind).sort((a, b) => a.position - b.position || a.title.localeCompare(b.title));
  const catOf = (i: GuideItem) => (cats[i.category] ? i.category : Object.keys(cats).at(-1)!);
  return Object.keys(cats).map((c) => ({ c, label: cats[c], items: list.filter((i) => catOf(i) === c) })).filter((g) => g.items.length);
}

/** What the family view adds: family-only entries, who added what, and editing. */
export interface FamilyView {
  memberName: (id: string | null) => string;
  onEdit: (item: GuideItem) => void;
}

/** The guide as a guest sees it, or, with `family`, the members' page "La maison". */
export function GuideView({ guide, family }: { guide: PublicGuide; family?: FamilyView }) {
  const point = guide.latitude !== null && guide.longitude !== null ? { lat: guide.latitude, lon: guide.longitude } : null;
  const links = directionLinks(point, guide.address);
  const infos = groups(guide.items, 'info', INFO_CATEGORIES);
  const recos = groups(guide.items, 'reco', RECO_CATEGORIES);

  return (
    <div className="guide">
      {family ? (
        <header>
          <h1>La maison</h1>
          <p className="hint">Les infos pratiques et les bons plans de la famille. Ce qui est marqué « Famille » n’est jamais montré aux invités.</p>
        </header>
      ) : (
        <header className="guide-head">
          <img src="maison.svg" alt="" className="logo" />
          <h1>Bienvenue au Bousquet</h1>
          {guide.intro && <RichText text={guide.intro} />}
        </header>
      )}

      {(point || guide.address || guide.access) && (
        <section className="card">
          <h2>Venir</h2>
          {point && <iframe className="map" title="Plan d’accès" src={mapEmbedUrl(point)} loading="lazy" />}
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
        </section>
      )}

      {infos.length > 0 && (
        <section className="card">
          <h2>Infos pratiques</h2>
          {infos.map((g) => (
            <div key={g.c} className="guide-group">
              <h3>{g.label}</h3>
              {g.c === 'depart'
                ? <ul className="plain checklist">{g.items.map((i) => (
                    <li key={i.id}><label className="check"><input type="checkbox" />
                      <span><strong className={i.important ? 'important-text' : ''}>{i.title}</strong>{i.body && <RichText text={i.body} />}</span></label>
                      {family && <EntryFooter item={i} family={family} />}</li>
                  ))}</ul>
                : g.items.map((i) => <GuideEntry key={i.id} item={i} family={family} />)}
            </div>
          ))}
        </section>
      )}

      {recos.length > 0 && (
        <section className="card">
          <h2>{family ? 'Bons plans' : 'Nos recommandations'}</h2>
          {recos.map((g) => (
            <div key={g.c} className="guide-group">
              <h3>{g.label}</h3>
              {g.items.map((i) => <GuideEntry key={i.id} item={i} family={family} />)}
            </div>
          ))}
        </section>
      )}
      {!family && <p className="hint center no-print">Bon séjour !{!import.meta.env.VITE_EMBEDDED && <> <button className="link" onClick={() => window.print()}>Imprimer ce livret</button></>}</p>}
    </div>
  );
}

function GuideEntry({ item, family }: { item: GuideItem; family?: FamilyView }) {
  const tel = item.phone ? telHref(item.phone) : null;
  const way = item.address ? directionLinks(null, item.address) : null;
  return (
    <div className={`guide-entry ${item.important ? 'important' : ''}`}>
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

/** "La maison": the guide for members, with family-only entries; everyone can add and correct. */
export function HouseInfo() {
  const h = useHouse();
  const { share_token: _t, ...settings } = h.guide.settings;
  const [edit, setEdit] = useState<GuideItem | { kind: GuideItem['kind'] } | null>(null);
  useEffect(() => {
    if (edit) window.scrollTo(0, 0);
  }, [edit]);

  if (edit) {
    const kind = edit.kind;
    const count = h.guide.items.filter((i) => i.kind === kind).length;
    return (
      <div className="page">
        <BackTitle>{'id' in edit ? 'Modifier' : kind === 'reco' ? 'Nouveau bon plan' : 'Nouvelle info'}</BackTitle>
        <ItemForm item={'id' in edit ? edit : null} kind={kind} count={count} onDone={() => setEdit(null)} />
      </div>
    );
  }
  return (
    <div className="page">
      <GuideView guide={{ ...settings, items: h.guide.items }} family={{ memberName: h.memberName, onEdit: setEdit }} />
      <div className="actions">
        <button className="big" onClick={() => setEdit({ kind: 'reco' })}>Ajouter un bon plan</button>
        <button className="big secondary" onClick={() => setEdit({ kind: 'info' })}>Ajouter une info pratique</button>
      </div>
    </div>
  );
}

/** Route for guests: loads the guide with the secret token, no account needed. */
export function PublicGuidePage({ store, token }: { store: Store; token: string }) {
  const [guide, setGuide] = useState<PublicGuide | null | undefined>(undefined);
  const [error, setError] = useState(false);
  useEffect(() => {
    document.title = 'Bienvenue au Bousquet';
    store.publicGuide(token).then(setGuide, () => setError(true));
  }, [store, token]);
  if (error) return <div className="center-page"><p>Le livret n’a pas pu être chargé. Vérifiez la connexion et réessayez.</p></div>;
  if (guide === undefined) return <div className="center-page"><p>Chargement…</p></div>;
  if (guide === null) return <div className="center-page"><h1>Le Bousquet</h1><p>Ce lien n’est plus valable. Demandez le nouveau à la personne qui vous reçoit.</p></div>;
  return <main><GuideView guide={guide} /></main>;
}

/** Members: write the guide and manage its link. */
export function GuideEditor() {
  const h = useHouse();
  const { settings, items } = h.guide;
  const [preview, setPreview] = useState(false);
  const [edit, setEdit] = useState<GuideItem | { kind: GuideItem['kind'] } | null>(null);

  if (preview) {
    const { share_token: _t, ...rest } = settings;
    return (
      <div className="page">
        <div className="info spread no-print"><span>Aperçu, tel que les invités le voient</span><button className="small-button" onClick={() => setPreview(false)}>Revenir</button></div>
        <GuideView guide={{ ...rest, items: items.filter((i) => !i.family_only) }} />
      </div>
    );
  }

  return (
    <div className="page">
      <BackTitle>Livret d’accueil</BackTitle>
      <p className="hint">Pour les invités sans compte : le plan, les infos pratiques et vos recommandations, sur une page à part. Tout le monde dans la famille peut le compléter.</p>
      <button className="secondary" onClick={() => setPreview(true)}>Voir comme un invité</button>

      <ShareCard />
      <SettingsCard />

      {(['info', 'reco'] as const).map((kind) => {
        const cats = kind === 'info' ? INFO_CATEGORIES : RECO_CATEGORIES;
        const list = items.filter((i) => i.kind === kind).sort((a, b) => a.position - b.position);
        return (
          <section key={kind} className="card">
            <h2>{kind === 'info' ? 'Infos pratiques' : 'Recommandations'}</h2>
            {kind === 'info' && <p className="hint">Pièce par pièce, consignes de départ, contacts utiles… Les numéros de téléphone deviennent cliquables. Codes d’alarme, de boîte à clés ou du Wi-Fi : cochez « Famille seulement », ils n’apparaîtront jamais dans le lien des invités.</p>}
            <ul className="plain rows">
              {list.map((i) => (
                <li key={i.id}>
                  <button className="row-link spread" onClick={() => setEdit(i)}>
                    <span>{i.title}<span className="muted small block">{cats[i.category] ?? cats[Object.keys(cats).at(-1)!]}{i.family_only && ' · famille seulement'}</span></span>
                    <span className="muted">Modifier</span>
                  </button>
                </li>
              ))}
            </ul>
            {edit && edit.kind === kind
              ? <ItemForm item={'id' in edit ? edit : null} kind={kind} count={list.length} onDone={() => setEdit(null)} />
              : <button className="secondary" onClick={() => setEdit({ kind })}>{kind === 'info' ? 'Ajouter une info' : 'Ajouter une recommandation'}</button>}
          </section>
        );
      })}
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

export function ItemForm({ item, kind, count, onDone }: { item: GuideItem | null; kind: GuideItem['kind']; count: number; onDone: () => void }) {
  const h = useHouse();
  const cats = kind === 'info' ? INFO_CATEGORIES : RECO_CATEGORIES;
  const [title, setTitle] = useState(item?.title ?? '');
  const [category, setCategory] = useState(item?.category ?? Object.keys(cats)[0]);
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
    if (ok) onDone();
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
        <button type="button" className="secondary" onClick={onDone}>Annuler</button>
        {item && <button type="button" className="danger" onClick={remove}>Supprimer</button>}
      </div>
    </form>
  );
}

