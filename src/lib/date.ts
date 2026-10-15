// Local-time date helpers. Dates are keys in `yyyy-mm-dd` format.

export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export const today = () => dateKey();

export function fmt(key: string, opts: Intl.DateTimeFormatOptions): string {
  return parseKey(key).toLocaleDateString('en-US', opts);
}

export const fmtLong = (k: string) => fmt(k, { weekday: 'long', month: 'long', day: 'numeric' });
export const fmtMed = (k: string) => fmt(k, { weekday: 'short', month: 'short', day: 'numeric' });
export const fmtShort = (k: string) => fmt(k, { month: 'short', day: 'numeric' });

export const monthLabel = (year: number, month: number) =>
  new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

/** Month grid for a calendar view. Month is 0-based. Weeks start on Monday.
 *  Returns rows of 7 cells; null = padding cell outside the month. */
export function monthMatrix(year: number, month: number): (string | null)[][] {
  const first = new Date(year, month, 1);
  const dow = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((dow + daysInMonth) / 7);
  const rows: (string | null)[][] = [];
  const cur = new Date(year, month, 1 - dow);
  for (let w = 0; w < weeks; w++) {
    const row: (string | null)[] = [];
    for (let i = 0; i < 7; i++) {
      row.push(cur.getMonth() === month ? dateKey(cur) : null);
      cur.setDate(cur.getDate() + 1);
    }
    rows.push(row);
  }
  return rows;
}

export function monthDays(year: number, month: number): string[] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const out: string[] = [];
  for (let i = 1; i <= daysInMonth; i++) out.push(dateKey(new Date(year, month, i)));
  return out;
}

export function timeAgo(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
