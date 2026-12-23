const through = async (b: Uint8Array<ArrayBuffer>, s: GenericTransformStream) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());
/** Any value as a short text that fits in an address. */
export async function squash(v: unknown): Promise<string> { const b = await through(new TextEncoder().encode(JSON.stringify(v)), new CompressionStream('deflate-raw')); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
/** Null when the text is not one of ours. */
export async function unsquash(s: string): Promise<unknown> { try { const b = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); return JSON.parse(new TextDecoder().decode(await through(b, new DecompressionStream('deflate-raw')))); } catch { return null; } }
