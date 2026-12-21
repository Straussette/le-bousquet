import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

export const Dot = ({ color }: { color?: string }) => <span className="dot" style={{ background: color ?? '#999' }} aria-hidden />;

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

export function BackTitle({ children }: { children: ReactNode }) {
  const nav = useNavigate();
  return (
    <div className="back-title">
      <button className="link" onClick={() => nav(-1)} aria-label="Retour">‹ Retour</button>
      <h1>{children}</h1>
    </div>
  );
}

export const RENTAL_COLOR = '#3a4250';

type StayLike = { kind?: 'famille' | 'location'; guest_name?: string; member_id: string };
type Names = { memberName: (id: string | null) => string; member: (id: string | null) => { color: string } | undefined };

/** Who a stay is for: the member, or "Location : <tenants>". */
export const stayWho = (h: Names, s: StayLike) =>
  s.kind === 'location' ? `Location${s.guest_name ? ` : ${s.guest_name}` : ''}` : h.memberName(s.member_id);
export const stayColor = (h: Names, s: StayLike) => (s.kind === 'location' ? RENTAL_COLOR : h.member(s.member_id)?.color);
