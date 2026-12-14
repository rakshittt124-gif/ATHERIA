const IST = 'Asia/Kolkata';

export const inr = (paise: number, opts: { decimals?: boolean } = {}) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: opts.decimals ? 2 : 0,
    minimumFractionDigits: opts.decimals ? 2 : 0
  }).format(paise / 100);

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || IST;

export const fmtTime = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: tz() }).format(new Date(iso));

export const fmtDay = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: tz() }).format(new Date(iso));

export const fmtDateTime = (iso: string) => `${fmtDay(iso)} · ${fmtTime(iso)}`;

export const dayKey = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

export function relativeDay(iso: string) {
  const today = dayKey(new Date().toISOString());
  const tomorrow = dayKey(new Date(Date.now() + 86400000).toISOString());
  const k = dayKey(iso);
  if (k === today) return 'Today';
  if (k === tomorrow) return 'Tomorrow';
  return fmtDay(iso);
}

export const timezoneLabel = () => {
  const parts = new Intl.DateTimeFormat('en-IN', { timeZoneName: 'short' }).formatToParts(new Date());
  return parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
};

export const initials = (name: string) =>
  name
    .replace(/^(dr\.?|mr\.?|ms\.?|mrs\.?)\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

export const statusLabel: Record<string, string> = {
  pending_payment: 'Awaiting payment',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  expired: 'Expired'
};

/** Kilometres; locations are area centres, so anything closer reads as "under 1 km". */
export const fmtDistance = (km: number) => (km < 1 ? 'under 1 km' : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`);

/** "3rd floor, Hill Road, Bandra West, Mumbai 400050": skips parts the street address already contains. */
export function practiceAddress(t: { clinicAddress: string | null; locality: string | null; city: string | null; pincode: string | null }) {
  const street = t.clinicAddress ?? '';
  const has = (x: string) => street.toLowerCase().includes(x.toLowerCase());
  const area = [t.locality, t.city].filter((x): x is string => !!x && !has(x));
  return [street, ...area].filter(Boolean).join(', ') + (t.pincode && !has(t.pincode) ? ` ${t.pincode}` : '');
}
