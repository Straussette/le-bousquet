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
