export type RarLimit = 'sealed' | 'parts' | null;

const PEEK = 8192, MAX_HEADERS = 64;

/** Walks the first headers of a RAR to tell a password or a cut volume from real damage. */
export async function rarLimit(file: Blob): Promise<RarLimit> {
  const peek = async (at: number) => new Uint8Array(await file.slice(at, at + PEEK).arrayBuffer());
  const modern = (await peek(0))[6] === 1;
  let at = modern ? 8 : 7;
  for (let n = 0; n < MAX_HEADERS && at < file.size; n++) {
    const b = await peek(at); if (b.length < 7) return null;
    const step = modern ? readV5(b) : readV4(b); if (!step) return null;
    if (step.limit) return step.limit; if (step.last) return null;
    at += step.length;
  }
  return null;
}

interface Header { length: number; limit: RarLimit; last: boolean }

function readV4(b: Uint8Array): Header | null {
  const view = new DataView(b.buffer), type = b[2], flags = view.getUint16(3, true), size = view.getUint16(5, true); if (size < 7) return null;
  const extra = flags & 0x8000 && b.length >= 11 ? view.getUint32(7, true) : 0;
  const limit: RarLimit = type === 0x73 ? (flags & 0x80 ? 'sealed' : flags & 1 ? 'parts' : null) : type === 0x74 && flags & 4 ? 'sealed' : null;
  return { length: size + extra, limit, last: type === 0x7b };
}

function readV5(b: Uint8Array): Header | null {
  let i = 4;
  const vint = () => { let value = 0, scale = 1; for (let k = 0; k < 8 && i < b.length; k++) { const byte = b[i++]; value += (byte & 0x7f) * scale; if (byte < 0x80) break; scale *= 128; } return value; };
  const size = vint(), start = i, type = vint(), flags = vint(); if (!size) return null;
  const extra = flags & 1 ? vint() : 0, data = flags & 2 ? vint() : 0;
  let limit: RarLimit = type === 4 ? 'sealed' : null;
  if (type === 1 && vint() & 1) limit = 'parts';
  if (type === 2) for (i = start + size - extra; i < Math.min(start + size, b.length);) { const length = vint(), from = i; if (!length) break; if (vint() === 1) limit = 'sealed'; i = from + length; }
  return { length: start + size + data, limit, last: type === 5 };
}
