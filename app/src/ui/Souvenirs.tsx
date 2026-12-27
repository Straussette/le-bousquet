import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { blockSpan, groupPhotos, hikePhotos, type PhotoGroup } from '../domain/photos';
import { isNetworkError, retryOnNetwork } from '../domain/retry';
import type { Photo } from '../domain/types';
import type { PhotoSize } from '../data/store';
import { canEditPhoto, canRemoveComment, useHouse } from '../house';
import { Field } from './bits';
import { ask, tell } from './dialog';
import { dayRange, fmtLong, fmtMonth, fmtStamp, plural } from './format';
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

/** The button that adds photos to the album, on a hike if `hikeId` is given. */
export function AddPhotos({ hikeId = null }: { hikeId?: string | null }) {
  const h = useHouse();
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
        await retryOnNetwork(() => h.store.addPhoto({ ...photo, hike_id: hikeId }));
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
    <>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => void add(e.target.files)} aria-label="Choisir des photos" />
      <button className="big" disabled={Boolean(progress)} onClick={() => input.current?.click()}>
        {progress ?? 'Ajouter des photos'}
      </button>
    </>
  );
}

function PhotoGrid({ photos, thumbs, query = '' }: { photos: Photo[]; thumbs: Record<string, string>; query?: string }) {
  const h = useHouse();
  const counts = useMemo(() => {
    const n = new Map<string, number>();
    for (const c of h.photoComments) n.set(c.photo_id, (n.get(c.photo_id) ?? 0) + 1);
    return n;
  }, [h.photoComments]);
  return (
    <div className="photo-grid">
      {photos.map((p) => {
        const n = counts.get(p.id) ?? 0;
        const label = (p.caption || `Photo du ${fmtLong(p.taken_on)}`) + (n ? `, ${plural(n, 'commentaire', 'commentaires')}` : '');
        return (
          <Link key={p.id} to={`/souvenir/${p.id}${query}`} className="photo-thumb" aria-label={label}>
            {thumbs[p.id] ? <img src={thumbs[p.id]} alt="" loading="lazy" /> : <span className="photo-wait" />}
            {n > 0 && <span className="photo-count" aria-hidden="true">💬 {n}</span>}
          </Link>
        );
      })}
    </div>
  );
}

/** On a hike's sheet, for members: its photos, and the button to add some. */
export function HikePhotos({ hikeId }: { hikeId: string }) {
  const h = useHouse();
  const photos = hikePhotos(h.photos, hikeId);
  const thumbs = usePhotoUrls(photos.map((p) => p.id), 'thumb');
  return (
    <section className="card stack">
      <h2>Photos de la balade</h2>
      {photos.length > 0 ? <PhotoGrid photos={photos} thumbs={thumbs} query={`?balade=${hikeId}`} />
        : <p className="muted">Pas encore de photo de cette balade.</p>}
      <AddPhotos hikeId={hikeId} />
      <p className="hint">Elles vont aussi dans les Souvenirs. Seule la famille les voit, pas les invités.</p>
    </section>
  );
}

export function Souvenirs() {
  const h = useHouse();
  const groups = useGroups();
  const thumbs = usePhotoUrls(h.photos.map((p) => p.id), 'thumb');
  return (
    <div className="page">
      <h1>Souvenirs</h1>
      <p className="hint">L’album de la famille. Les photos prises pendant une venue sont rangées ensemble.</p>
      <AddPhotos />
      {groups.length === 0 && <p className="muted">Aucune photo pour l’instant. Ajoutez les vôtres !</p>}
      {groups.map((g) => {
        const { title, who } = groupTitle(h, g);
        return (
          <section key={g.key} className="photo-group">
            <h2>{title}</h2>
            <p className="muted small">{who ? `${who} · ` : ''}{plural(g.photos.length, 'photo', 'photos')}</p>
            <PhotoGrid photos={g.photos} thumbs={thumbs} />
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
  // Opened from a hike, the arrows stay among that hike's photos.
  const hikeId = useSearchParams()[0].get('balade');
  const order = hikeId ? hikePhotos(h.photos, hikeId) : groups.flatMap((g) => g.photos);
  const home = hikeId ? `/balades/${hikeId}` : '/souvenirs';
  const go = (p: Photo | undefined) => p && nav(`/souvenir/${p.id}${hikeId ? `?balade=${hikeId}` : ''}`, { replace: true });
  const i = order.findIndex((p) => p.id === id);
  const photo: Photo | undefined = order[i];
  const group = groups.find((g) => g.photos.some((p) => p.id === id));
  const urls = usePhotoUrls(photo ? [photo.id] : [], 'photo');
  const [editing, setEditing] = useState(false);

  if (!photo || !group) {
    return (
      <div className="page">
        <p>Cette photo n’existe plus.</p>
        <Link to={home}>{hikeId ? 'Revenir à la balade' : 'Revenir aux souvenirs'}</Link>
      </div>
    );
  }
  const prev = order[i - 1];
  const next = order[i + 1];
  const editable = canEditPhoto(h.me, photo);
  const hike = h.hikeNames.find((x) => x.id === photo.hike_id);
  const { title, who } = groupTitle(h, group);

  const remove = async () => {
    if (!await ask('Retirer cette photo de l’album ?', 'Retirer', true)) return;
    if (await h.act(() => h.store.deletePhoto(photo))) nav(home, { replace: true });
  };

  return (
    <div className="page photo-page">
      <div className="spread">
        <Link to={home}>{hikeId ? '‹ La balade' : '‹ Souvenirs'}</Link>
        <span className="muted small">{i + 1} / {order.length}</span>
      </div>
      <div className="photo-full" style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
        {urls[photo.id] ? <img src={urls[photo.id]} alt={photo.caption} /> : <span className="photo-wait" />}
      </div>
      <div className="spread">
        <button className="secondary" disabled={!prev} onClick={() => go(prev)}>‹ Plus récente</button>
        <button className="secondary" disabled={!next} onClick={() => go(next)}>Plus ancienne ›</button>
      </div>
      {editing ? (
        <PhotoForm photo={photo} onDone={() => setEditing(false)} />
      ) : (
        <div className="card">
          {photo.caption && <p className="photo-caption">{photo.caption}</p>}
          <p>{fmtLong(photo.taken_on)}</p>
          <p className="muted small">{title}{who ? ` · ${who}` : ''}</p>
          {hike && <p className="muted small">Balade : <Link to={`/balades/${hike.id}`}>{hike.name}</Link></p>}
          <p className="muted small">Ajoutée par {h.memberName(photo.created_by)}</p>
          {editable && (
            <div className="spread">
              <button className="secondary" onClick={() => setEditing(true)}>{photo.caption ? 'Modifier' : 'Ajouter une légende'}</button>
              <button className="danger" onClick={() => void remove()}>Retirer la photo</button>
            </div>
          )}
        </div>
      )}
      <Comments photoId={photo.id} />
    </div>
  );
}

/** What the family says about a photo: oldest first, then a box to add one. */
function Comments({ photoId }: { photoId: string }) {
  const h = useHouse();
  const comments = h.photoComments.filter((c) => c.photo_id === photoId);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setSending(true);
    if (await h.act(() => h.store.addPhotoComment(photoId, body))) setText('');
    setSending(false);
  };
  const remove = async (id: string) => {
    if (await ask('Retirer ce commentaire ?', 'Retirer', true)) await h.act(() => h.store.deletePhotoComment(id));
  };
  return (
    <section className="card stack" aria-label="Commentaires">
      <h2>{comments.length ? plural(comments.length, 'commentaire', 'commentaires') : 'Commentaires'}</h2>
      {comments.length === 0 && <p className="muted">Pas encore de commentaire. Soyez le premier !</p>}
      {comments.map((c) => (
        <div key={c.id} className="comment">
          <p className="comment-head"><strong>{h.memberName(c.member_id)}</strong> <span className="muted small">{fmtStamp(c.created_at)}</span></p>
          <p className="comment-body">{c.body}</p>
          {canRemoveComment(h.me, c) && (
            <button className="link small" onClick={() => void remove(c.id)}>Retirer</button>
          )}
        </div>
      ))}
      <form className="stack" onSubmit={send}>
        <Field label="Votre commentaire">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={2000} placeholder="Un souvenir, une anecdote…" />
        </Field>
        <button type="submit" disabled={sending || !text.trim()}>{sending ? 'Envoi…' : 'Envoyer'}</button>
      </form>
    </section>
  );
}

function PhotoForm({ photo, onDone }: { photo: Photo; onDone: () => void }) {
  const h = useHouse();
  const [caption, setCaption] = useState(photo.caption);
  const [day, setDay] = useState(photo.taken_on);
  const [hikeId, setHikeId] = useState(photo.hike_id ?? '');
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (await h.act(() => h.store.updatePhoto(photo.id, { caption: caption.trim(), taken_on: day || photo.taken_on, hike_id: hikeId || null }))) onDone();
  };
  return (
    <form className="card stack" onSubmit={save}>
      <Field label="Légende"><input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Qui, quoi, où…" autoFocus /></Field>
      <Field label="Date de la photo"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} required /></Field>
      {h.hikeNames.length > 0 && (
        <Field label="Balade (facultatif)">
          <select value={hikeId} onChange={(e) => setHikeId(e.target.value)}>
            <option value="">Aucune</option>
            {h.hikeNames.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </Field>
      )}
      <div className="spread">
        <button type="button" className="secondary" onClick={onDone}>Annuler</button>
        <button type="submit">Enregistrer</button>
      </div>
    </form>
  );
}
