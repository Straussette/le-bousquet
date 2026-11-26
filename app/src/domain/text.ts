export type TextPart = { kind: 'text'; text: string } | { kind: 'url'; text: string; href: string } | { kind: 'tel'; text: string; href: string };

// French phone numbers: 0612345678, 06 12 34 56 78, 06.12.34.56.78, +33 6 12 34 56 78.
const PHONE = /(?:\+33\s?[1-9]|\b0[1-9])(?:[\s.-]?\d{2}){4}\b/;
const URL = /https?:\/\/[^\s]+/;
const TOKEN = new RegExp(`(${URL.source})|(${PHONE.source})`, 'g');

/** Splits a text into plain parts, web links and tappable phone numbers. */
export function linkify(text: string): TextPart[] {
  const out: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ kind: 'text', text: text.slice(last, i) });
    if (m[1]) out.push({ kind: 'url', text: m[1], href: m[1] });
    else {
      const digits = m[2].replace(/[^\d+]/g, '');
      out.push({ kind: 'tel', text: m[2], href: `tel:${digits.startsWith('+') ? digits : `+33${digits.slice(1)}`}` });
    }
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}
