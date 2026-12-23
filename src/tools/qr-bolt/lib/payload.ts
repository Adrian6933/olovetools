import { buildEmail, buildGeo, buildSms, buildTel, buildVCard, buildWifi } from './qr';

export type Mode = 'url' | 'text' | 'wifi' | 'vcard' | 'whatsapp' | 'email' | 'sms' | 'tel' | 'event' | 'geo' | 'sepa' | 'crypto';
export type Values = Record<string, string>;

const icsDate = (v: string) => v.replace(/[-:]/g, '').padEnd(15, '0');
const icsText = (v: string) => v.replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\r?\n/g, '\\n');

/** IBAN checksum (ISO 13616): the digits moved to the end must give 1 mod 97. */
export function ibanOk(raw: string): boolean {
  const s = raw.replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  let rest = 0;
  for (const ch of s.slice(4) + s.slice(0, 4)) {
    const n = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of n) rest = (rest * 10 + Number(d)) % 97;
  }
  return rest === 1;
}

/** The text inside the code, or '' while the required fields are empty. */
export function buildPayload(mode: Mode, v: Values): string {
  const g = (k: string) => (v[k] ?? '').trim();
  switch (mode) {
    case 'url': {
      const u = g('url');
      return !u ? '' : /^[a-z][a-z0-9+.-]*:/i.test(u) ? u : `https://${u}`;
    }
    case 'text': return v.text ?? '';
    case 'wifi': return g('ssid') ? buildWifi({ ssid: v.ssid, password: v.password ?? '', security: (v.security as any) || 'WPA' }) : '';
    case 'email': return g('address') ? buildEmail({ address: g('address'), subject: g('subject'), body: v.body ?? '' }) : '';
    case 'sms': return g('number') ? buildSms({ number: g('number'), message: v.message ?? '' }) : '';
    case 'tel': return g('number') ? buildTel(g('number')) : '';
    case 'geo': return g('lat') && g('lon') ? buildGeo(g('lat'), g('lon')) : '';
    case 'vcard':
      return g('firstName') || g('lastName') || g('organization')
        ? buildVCard({ firstName: g('firstName'), lastName: g('lastName'), organization: g('organization'), jobTitle: g('jobTitle'), phone: g('phone'), email: g('email'), website: g('website'), address: g('address') })
        : '';
    case 'whatsapp': {
      const n = g('number').replace(/\D/g, '');
      return n ? `https://wa.me/${n}${g('message') ? `?text=${encodeURIComponent(g('message'))}` : ''}` : '';
    }
    case 'event':
      return g('title') && g('start')
        ? ['BEGIN:VEVENT', `SUMMARY:${icsText(g('title'))}`, `DTSTART:${icsDate(g('start'))}`, ...(g('end') ? [`DTEND:${icsDate(g('end'))}`] : []), ...(g('place') ? [`LOCATION:${icsText(g('place'))}`] : []), 'END:VEVENT'].join('\n')
        : '';
    case 'sepa': {
      // EPC069-12 "scan to pay": the line order is fixed and empty lines count.
      const amount = Number(g('amount').replace(',', '.'));
      return g('name') && ibanOk(g('iban'))
        ? ['BCD', '002', '1', 'SCT', '', g('name').slice(0, 70), g('iban').replace(/\s/g, '').toUpperCase(), amount > 0 ? `EUR${amount.toFixed(2)}` : '', '', '', g('ref').slice(0, 140)].join('\n').trimEnd()
        : '';
    }
    case 'crypto': {
      const q = new URLSearchParams();
      if (Number(g('amount')) > 0) q.set('amount', g('amount'));
      if (g('ref')) q.set('label', g('ref'));
      return g('address') ? `${g('coin') || 'bitcoin'}:${g('address')}${q.size ? `?${q}` : ''}` : '';
    }
  }
}

/** Bulk list: one code per line, `content` or `content<tab|;|,>name`. URLs keep their commas unless a name follows. */
export function parseBulk(text: string): Array<{ data: string; name: string }> {
  const used = new Map<string, number>();
  return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 500).map((line, i) => {
    const m = line.match(/^(.*?)(?:\t|\s*;\s*|,\s*)([^,;\t/:?=&]+)$/);
    const data = (m ? m[1] : line).trim();
    const base = (m ? m[2] : `qr-${String(i + 1).padStart(3, '0')}`).trim().replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80);
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    return { data, name: n ? `${base}-${n + 1}` : base };
  });
}
