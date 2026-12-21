import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { blockSpan, groupPhotos, type PhotoGroup } from '../domain/photos';
import { isNetworkError, retryOnNetwork } from '../domain/retry';
import type { Photo } from '../domain/types';
import type { PhotoSize } from '../data/store';
import { canEditPhoto, useHouse } from '../house';
import { Field } from './bits';
import { ask, tell } from './dialog';
import { dayRange, fmtLong, fmtMonth, plural } from './format';
import { preparePhoto } from './photo-file';

/** Links to show photos; fetched again when the list of photos changes. */
function usePhotoUrls(ids: string[], size: PhotoSize): Record<string, string> {
  const h = useHouse();
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = ids.join(',');
  useEffect(() => {
    let live = true;
    if (!key) {
      setUrls({});
      return;
    }
    h.store.photoUrls(key.split(','), size).then((u) => live && setUrls(u)).catch(() => live && setUrls({}));
    return () => {
      live = false;
    };
  }, [h.store, key, size]);
  return urls;
}

function useGroups(): PhotoGroup[] {
  const h = useHouse();
  return useMemo(() => groupPhotos(h.photos, h.stays), [h.photos, h.stays]);
}

function groupTitle(h: ReturnType<typeof useHouse>, g: PhotoGroup): { title: string; who?: string } {
  if (g.kind === 'month') return { title: fmtMonth(`${g.month}-01`) };
  const { start, end } = blockSpan(g.stays);
  const who = [...new Set(g.stays.map((s) => h.memberName(s.member_id)))].join(', ');
  return { title: dayRange(start, end), who };
}

export function Souvenirs() {
  const h = useHouse();
  const groups = useGroups();
  const thumbs = usePhotoUrls(h.photos.map((p) => p.id), 'thumb');
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);

  const add = async (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (input.current) input.current.value = '';
    if (!files.length) return;
    const failed: string[] = [];
    for (const [i, f] of files.entries()) {
      setProgress(files.length > 1 ? `Envoi de la photo ${i + 1} sur ${files.length}…` : 'Envoi de la photo…');
      try {
        const photo = await preparePhoto(f);
        await retryOnNetwork(() => h.store.addPhoto(photo));
      } catch (e) {
        failed.push(`${f.name} (${isNetworkError(e) ? 'connexion coupée' : e instanceof Error ? e.message : String(e)})`);
      }
    }
    setProgress(null);
    await h.reload();
    if (failed.length) {
      void tell(`Ces photos n’ont pas pu être ajoutées : ${failed.join(', ')}. Vous pouvez les choisir à nouveau, les autres sont bien dans l’album.`);
    }
  };

  return (
    <div className="page">
      <h1>Souvenirs</h1>
      <p className="hint">L’album de la famille. Les photos prises pendant une venue sont rangées ensemble.</p>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => void add(e.target.files)} aria-label="Choisir des photos" />
      <button className="big" disabled={Boolean(progress)} onClick={() => input.current?.click()}>
        {progress ?? 'Ajouter des photos'}
      </button>
      {groups.length === 0 && <p className="muted">Aucune photo pour l’instant. Ajoutez les vôtres !</p>}
      {groups.map((g) => {
        const { title, who } = groupTitle(h, g);
        return (
          <section key={g.key} className="photo-group">
            <h2>{title}</h2>
            <p className="muted small">{who ? `${who} · ` : ''}{plural(g.photos.length, 'photo', 'photos')}</p>
            <div className="photo-grid">
              {g.photos.map((p) => (
                <Link key={p.id} to={`/souvenir/${p.id}`} className="photo-thumb" aria-label={p.caption || `Photo du ${fmtLong(p.taken_on)}`}>
                  {thumbs[p.id] ? <img src={thumbs[p.id]} alt="" loading="lazy" /> : <span className="photo-wait" />}
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function PhotoView() {
  const h = useHouse();
  const nav = useNavigate();
  const { id } = useParams();
  const groups = useGroups();
  const order = groups.flatMap((g) => g.photos);
  const i = order.findIndex((p) => p.id === id);
  const photo: Photo | undefined = order[i];
  const group = groups.find((g) => g.photos.some((p) => p.id === id));
  const urls = usePhotoUrls(photo ? [photo.id] : [], 'photo');
  const [editing, setEditing] = useState(false);

  if (!photo || !group) {
    return (
      <div className="page">
        <p>Cette photo n’existe plus.</p>
        <Link to="/souvenirs">Revenir aux souvenirs</Link>
      </div>
    );
  }
  const prev = order[i - 1];
  const next = order[i + 1];
  const editable = canEditPhoto(h.me, photo);
  const { title, who } = groupTitle(h, group);

  const remove = async () => {
    if (!await ask('Retirer cette photo de l’album ?', 'Retirer', true)) return;
    if (await h.act(() => h.store.deletePhoto(photo))) nav('/souvenirs', { replace: true });
  };

  return (
    <div className="page photo-page">
      <div className="spread">
        <Link to="/souvenirs">‹ Souvenirs</Link>
        <span className="muted small">{i + 1} / {order.length}</span>
      </div>
      <div className="photo-full" style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
        {urls[photo.id] ? <img src={urls[photo.id]} alt={photo.caption} /> : <span className="photo-wait" />}
      </div>
      <div className="spread">
        <button className="secondary" disabled={!prev} onClick={() => prev && nav(`/souvenir/${prev.id}`, { replace: true })}>‹ Plus récente</button>
        <button className="secondary" disabled={!next} onClick={() => next && nav(`/souvenir/${next.id}`, { replace: true })}>Plus ancienne ›</button>
      </div>
      {editing ? (
        <PhotoForm photo={photo} onDone={() => setEditing(false)} />
      ) : (
        <div className="card">
          {photo.caption && <p className="photo-caption">{photo.caption}</p>}
          <p>{fmtLong(photo.taken_on)}</p>
          <p className="muted small">{title}{who ? ` · ${who}` : ''}</p>
          <p className="muted small">Ajoutée par {h.memberName(photo.created_by)}</p>
          {editable && (
            <div className="spread">
              <button className="secondary" onClick={() => setEditing(true)}>{photo.caption ? 'Modifier' : 'Ajouter une légende'}</button>
              <button className="danger" onClick={() => void remove()}>Retirer la photo</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PhotoForm({ photo, onDone }: { photo: Photo; onDone: () => void }) {
  const h = useHouse();
  const [caption, setCaption] = useState(photo.caption);
  const [day, setDay] = useState(photo.taken_on);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (await h.act(() => h.store.updatePhoto(photo.id, { caption: caption.trim(), taken_on: day || photo.taken_on }))) onDone();
  };
  return (
    <form className="card stack" onSubmit={save}>
      <Field label="Légende"><input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Qui, quoi, où…" autoFocus /></Field>
      <Field label="Date de la photo"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} required /></Field>
      <div className="spread">
        <button type="button" className="secondary" onClick={onDone}>Annuler</button>
        <button type="submit">Enregistrer</button>
      </div>
    </form>
  );
}
