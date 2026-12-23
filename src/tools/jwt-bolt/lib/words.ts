import type { Algorithm, KeyInput } from '../types';

export const SECRET = 'a-string-secret-at-least-256-bits-long';
/** The token inside whatever was pasted: a header line, a cookie, a JSON answer, quotes or line breaks. */
export function findToken(text: string): string {
  const flat = text.trim().replace(/^bearer\s+/i, '').replace(/^["']|["']$/g, ''), joined = flat.replace(/\s+/g, '');
  if (/^[\w-]+=*\.[\w-]*=*(\.[\w-]*=*)*$/.test(joined)) return joined; return flat.match(/eyJ[\w-]+\.[\w-]+\.[\w-]*/)?.[0] ?? flat;
}
/** What kind of key a text is, so nobody has to choose from a list. */
export function readKey(text: string, base64: boolean): KeyInput {
  const k = text.trim(); if (/^-----BEGIN/.test(k)) return { kind: 'pem', text: k };
  if (/^[{[]/.test(k)) try { const j = JSON.parse(k); return { kind: Array.isArray(j) || Array.isArray(j.keys) ? 'jwks' : 'jwk', text: k }; } catch { /* a secret that happens to start with a brace */ }
  return { kind: base64 ? 'secret-base64' : 'secret-utf8', text };
}
/** Placeholders from docs and tutorials that end up in production. */
export const DEFAULTS = ['secret', 'your-256-bit-secret', 'your-384-bit-secret', 'your-512-bit-secret', 'your_jwt_secret', 'jwt_secret', 'jwtsecret', 'supersecret', 'super-secret', 'secretkey', 'secret_key', 'mysecret', 'my-secret', 'mysecretkey', 'changeme', 'change-me', 'password', 'key', 'test', '123456', 'shhhhh', SECRET];
const STEPS: Array<[Intl.RelativeTimeFormatUnit, number]> = [['year', 31557600], ['month', 2629800], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
/** "in 3 hours", "2 days ago". */
export function ago(seconds: number, lang: string): string { const [u, s] = STEPS.find(([, n]) => Math.abs(seconds) >= n) ?? STEPS[5]; return new Intl.RelativeTimeFormat(lang, { numeric: 'always' }).format(Math.trunc(seconds / s), u); }
const isTime = (k: string, v: unknown): v is number => typeof v === 'number' && v > 1e8 && v < 1e11 && /^(exp|nbf|iat|auth_time|updated_at)$|_at$/.test(k);
export function tell(key: string, v: unknown, lang: string): string { if (isTime(key, v)) return new Date(v * 1000).toLocaleString(lang, { dateStyle: 'long', timeStyle: 'short' }); return typeof v === 'string' ? v : Array.isArray(v) && v.every(x => typeof x !== 'object') ? v.join(', ') : JSON.stringify(v); }
export type Snippet = 'node' | 'python' | 'php' | 'go' | 'java';
export function snippet(as: Snippet, alg: Algorithm): string {
  const secret = alg.startsWith('HS');
  switch (as) {
    case 'node': return secret ? `import { jwtVerify } from 'jose';\n\nconst key = new TextEncoder().encode(process.env.JWT_SECRET);\nconst { payload } = await jwtVerify(token, key, { algorithms: ['${alg}'] });\n` : `import { importSPKI, jwtVerify } from 'jose';\n\nconst key = await importSPKI(process.env.JWT_PUBLIC_KEY, '${alg}');\nconst { payload } = await jwtVerify(token, key, { algorithms: ['${alg}'] });\n`;
    case 'python': return `import os\nimport jwt  # pip install "pyjwt[crypto]"\n\npayload = jwt.decode(token, os.environ["${secret ? 'JWT_SECRET' : 'JWT_PUBLIC_KEY'}"], algorithms=["${alg}"])\n`;
    case 'php': return `<?php\nuse Firebase\\JWT\\JWT;\nuse Firebase\\JWT\\Key;\n\n$payload = JWT::decode($token, new Key(getenv('${secret ? 'JWT_SECRET' : 'JWT_PUBLIC_KEY'}'), '${alg}'));\n`;
    case 'go': return `token, err := jwt.Parse(raw, func(t *jwt.Token) (any, error) {\n\treturn ${secret ? '[]byte(os.Getenv("JWT_SECRET")), nil' : alg === 'EdDSA' ? 'jwt.ParseEdPublicKeyFromPEM([]byte(os.Getenv("JWT_PUBLIC_KEY")))' : alg.startsWith('ES') ? 'jwt.ParseECPublicKeyFromPEM([]byte(os.Getenv("JWT_PUBLIC_KEY")))' : 'jwt.ParseRSAPublicKeyFromPEM([]byte(os.Getenv("JWT_PUBLIC_KEY")))'}\n}, jwt.WithValidMethods([]string{"${alg}"}))\n`;
    case 'java': return `Claims payload = Jwts.parser()\n    .verifyWith(${secret ? 'Keys.hmacShaKeyFor(System.getenv("JWT_SECRET").getBytes(UTF_8))' : 'publicKey'})\n    .build()\n    .parseSignedClaims(token)\n    .getPayload();\n`;
  }
}
