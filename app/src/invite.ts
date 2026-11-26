// The invitation token from a '#/rejoindre/<token>' link, kept until the person has joined:
// signing in may reload the page (e-mail link) or happen later.
const KEY = 'le-bousquet-invite';
const PATTERN = /#\/rejoindre\/([0-9a-f-]{36})/i;

export function captureInvite(hash: string = window.location.hash): void {
  const m = PATTERN.exec(hash);
  if (!m) return;
  try {
    localStorage.setItem(KEY, m[1].toLowerCase());
  } catch {
    pendingInMemory = m[1].toLowerCase();
  }
}

let pendingInMemory: string | null = null;

export function pendingInvite(): string | null {
  try {
    return localStorage.getItem(KEY) ?? pendingInMemory;
  } catch {
    return pendingInMemory;
  }
}

export function clearInvite(): void {
  pendingInMemory = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
