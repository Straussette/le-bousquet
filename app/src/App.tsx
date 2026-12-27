import { useEffect, useMemo, useState } from 'react';
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { DemoStore } from './data/demo';
import { supabase, SupabaseStore } from './data/supabase';
import { HouseProvider, useHouse } from './house';
import { Accounts } from './ui/Accounts';
import { Calendar } from './ui/Calendar';
import { DocumentForm, Documents } from './ui/Documents';
import { ExpenseForm } from './ui/ExpenseForm';
import { Expenses } from './ui/Expenses';
import { HikesPage } from './ui/Hikes';
import { Home } from './ui/Home';
import { Login } from './ui/Login';
import { Join } from './ui/Join';
import { GuideEditor, HouseInfo, PublicGuidePage } from './ui/Guide';
import { captureInvite, clearInvite, pendingInvite } from './invite';
import { Settings } from './ui/Settings';
import { PhotoView, Souvenirs } from './ui/Souvenirs';
import { StayForm } from './ui/StayForm';
import { ask } from './ui/dialog';

captureInvite();

// A guest's link to the guide: no account, no app around it.
const GUEST = /^#\/livret\/([0-9a-f-]{36})/i.exec(window.location.hash);

export function App() {
  if (GUEST) {
    const store = supabase ? new SupabaseStore(supabase) : new DemoStore();
    return <PublicGuidePage store={store} token={GUEST[1].toLowerCase()} />;
  }
  return supabase ? <WithSupabase /> : <Demo />;
}

function DemoJoin() {
  return (
    <div className="page">
      <h1>Lien d’invitation</h1>
      <p>Dans la vraie app, ce lien permet à la personne de s’inscrire avec son e-mail et son prénom, avec le rôle du lien.</p>
      <p className="muted">En démo, choisissez qui vous êtes dans le bandeau du haut.</p>
    </div>
  );
}

function Shell() {
  const h = useHouse();
  return (
    <HashRouter>
      {h.store.demo && <DemoBar />}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/calendrier" element={<Calendar />} />
          <Route path="/sejour/nouveau" element={<StayForm key="new" />} />
          <Route path="/sejour/:id" element={<StayForm />} />
          <Route path="/depenses" element={<Expenses />} />
          <Route path="/depense/nouvelle" element={<ExpenseForm key="new" />} />
          <Route path="/depense/:id" element={<ExpenseForm />} />
          <Route path="/comptes" element={<Accounts />} />
          <Route path="/papiers" element={<Documents />} />
          <Route path="/papier/nouveau" element={<DocumentForm key="new" />} />
          <Route path="/papier/:id" element={<DocumentForm />} />
          <Route path="/souvenirs" element={<Souvenirs />} />
          <Route path="/souvenir/:id" element={<PhotoView />} />
          <Route path="/reglages" element={<Settings />} />
          <Route path="/livret" element={<GuideEditor />} />
          <Route path="/balades/:id?" element={<HikesPage />} />
          <Route path="/maison" element={<HouseInfo />} />
          <Route path="/rejoindre/:token" element={h.store.demo ? <DemoJoin /> : <Home />} />
          <Route path="*" element={<Home />} />
        </Routes>
        {!h.store.demo && <p className="footer-links"><button className="link" onClick={() => supabase?.auth.signOut()}>Se déconnecter</button></p>}
      </main>
      <nav className="tabs">
        <NavLink to="/" end>Accueil</NavLink>
        <NavLink to="/calendrier">Calendrier</NavLink>
        <NavLink to="/depenses">Dépenses</NavLink>
        <NavLink to="/comptes">Comptes</NavLink>
        <NavLink to="/balades">Balades</NavLink>
        <NavLink to="/souvenirs">Souvenirs</NavLink>
      </nav>
    </HashRouter>
  );
}

const DEMO_ME = 'le-bousquet-demo-me';
const readMe = () => {
  try {
    return localStorage.getItem(DEMO_ME) ?? 'anne';
  } catch {
    return 'anne';
  }
};
let setDemoMe: (id: string) => void = () => {};

function Demo() {
  const store = useMemo(() => new DemoStore(), []);
  const [me, setMe] = useState(readMe);
  setDemoMe = (id) => {
    try {
      localStorage.setItem(DEMO_ME, id);
    } catch {
      // ignore
    }
    setMe(id);
  };
  return <HouseProvider store={store} meId={me}><Shell /></HouseProvider>;
}

function DemoBar() {
  const h = useHouse();
  return (
    <div className="demo-bar">
      <span>Démo. Je suis :</span>
      <select value={h.me.id} onChange={(e) => setDemoMe(e.target.value)}>
        {h.members.map((m) => <option key={m.id} value={m.id}>{m.display_name} ({m.role})</option>)}
      </select>
      <button className="link" onClick={async () => {
        if (!await ask('Remettre les données d’exemple ?')) return;
        (h.store as DemoStore).reset();
        await h.reload();
      }}>Réinitialiser</button>
    </div>
  );
}

function WithSupabase() {
  const db = supabase!;
  const store = useMemo(() => new SupabaseStore(db), [db]);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [memberId, setMemberId] = useState<string | null | undefined>(undefined);
  const [invite, setInvite] = useState(pendingInvite);

  useEffect(() => {
    void db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [db]);

  useEffect(() => {
    if (!session) {
      setMemberId(undefined);
      return;
    }
    void db.rpc('claim_member').then(({ data, error }) => {
      const id = error ? null : (data as string | null);
      if (id) clearInvite();
      setMemberId(id);
    });
  }, [db, session]);

  const signOut = () => {
    clearInvite();
    setInvite(null);
    void db.auth.signOut();
  };

  if (session === undefined) return <div className="center-page"><p>Chargement…</p></div>;
  if (!session) return <Login invited={Boolean(invite)} />;
  if (memberId === undefined) return <div className="center-page"><p>Chargement…</p></div>;
  if (!memberId && invite) {
    return (
      <Join email={session.user.email ?? ''} onCancel={signOut} onJoin={async (name) => {
        const { data, error } = await db.rpc('join_house', { invite, name });
        if (error) return error.message;
        clearInvite();
        window.location.hash = '#/';
        setMemberId(data as string);
        return null;
      }} />
    );
  }
  if (!memberId) {
    return (
      <div className="center-page">
        <h1>Pas encore invité</h1>
        <p>L’adresse {session.user.email} n’est pas encore enregistrée. Demandez à un gestionnaire le lien d’invitation, et ouvrez-le.</p>
        <button className="secondary" onClick={signOut}>Changer d’adresse</button>
      </div>
    );
  }
  return <HouseProvider store={store} meId={memberId}><Shell /></HouseProvider>;
}
