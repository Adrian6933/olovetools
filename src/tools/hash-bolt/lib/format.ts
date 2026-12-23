// ============================================================================
// Digest formatting.
// ----------------------------------------------------------------------------
// The worker always hands back lowercase hex, and every other representation is
// derived from it here. That is the whole reason switching to Base64 or to
// uppercase no longer re-reads a 4 GB file from disk.
// ============================================================================

export type OutputFormat = 'hex' | 'base64' | 'base64url';

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-f]/gi, '');
  const bytes = new Uint8Array(clean.length >> 1);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.substr(i * 2, 2), 16);
  }
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function formatDigest(hex: string, format: OutputFormat, uppercase: boolean): string {
  if (format === 'hex') return uppercase ? hex.toUpperCase() : hex;
  const base64 = bytesToBase64(hexToBytes(hex));
  if (format === 'base64') return base64;
  // Base64URL: what JWT, WebAuthn and Subresource-Integrity-adjacent tooling use.
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
