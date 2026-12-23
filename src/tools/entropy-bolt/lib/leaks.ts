/** Times a password shows up in known leaks. Only the first five letters of its SHA-1 leave the device. */
export async function timesLeaked(password: string): Promise<number> {
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password)))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  const r = await fetch(`https://api.pwnedpasswords.com/range/${h.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' }, referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(String(r.status));
  const line = (await r.text()).split(/\r?\n/).find(l => l.startsWith(h.slice(5))); return line ? +line.split(':')[1] : 0;
}
