import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Expense, Member, Photo, PhotoComment, Settlement, Stay } from './domain/types';
import type { HouseData, Store } from './data/store';
import { tell } from './ui/dialog';

interface House extends HouseData {
  store: Store;
  me: Member;
  isManager: boolean;
  reload: () => Promise<void>;
  /** Runs a change then reloads; returns false and shows the error if it failed. */
  act: (f: () => Promise<void>) => Promise<boolean>;
  memberName: (id: string | null) => string;
  member: (id: string | null) => Member | undefined;
}

const Ctx = createContext<House | null>(null);

export function useHouse(): House {
  const h = useContext(Ctx);
  if (!h) throw new Error('useHouse outside HouseProvider');
  return h;
}

export function HouseProvider({ store, meId, children }: { store: Store; meId: string; children: ReactNode }) {
  const [data, setData] = useState<HouseData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await store.load());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [store]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<House | null>(() => {
    if (!data) return null;
    const me = data.members.find((m) => m.id === meId) ?? data.members[0];
    if (!me) return null;
    const member = (id: string | null) => data.members.find((m) => m.id === id);
    const isManager = me.role === 'gestionnaire';
    return {
      ...data,
      // The database already applies this rule; repeated here for the demo store.
      documents: isManager ? data.documents : data.documents.filter((d) => d.visibility === 'tous'),
      store,
      me,
      isManager,
      reload,
      memberName: (id) => member(id)?.display_name ?? '?',
      member,
      act: async (f) => {
        try {
          await f();
          await reload();
          return true;
        } catch (e) {
          void tell(`Ça n’a pas marché : ${e instanceof Error ? e.message : String(e)}`);
          return false;
        }
      },
    };
  }, [data, meId, reload, store]);

  if (error) return <div className="center-page"><p>Impossible de charger les données : {error}</p><button onClick={reload}>Réessayer</button></div>;
  if (!value) return <div className="center-page"><p>Chargement…</p></div>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const canEditStay = (me: Member, s: Pick<Stay, 'member_id' | 'kind'>) => me.role === 'gestionnaire' || (s.member_id === me.id && s.kind !== 'location');
export const canEditExpense = (me: Member, e: Pick<Expense, 'created_by'>) => me.role === 'gestionnaire' || e.created_by === me.id;
export const canRecordSettlement = (me: Member, s: Pick<Settlement, 'from_member'>) => me.role === 'gestionnaire' || s.from_member === me.id;
export const canRemoveComment = (me: Member, c: Pick<PhotoComment, 'member_id'>) => me.role === 'gestionnaire' || c.member_id === me.id;
export const canEditPhoto = (me: Member, p: Pick<Photo, 'created_by'>) => me.role === 'gestionnaire' || p.created_by === me.id;
