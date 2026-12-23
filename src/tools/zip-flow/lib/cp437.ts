// Names written before UTF-8: by the ZIP standard they are in the alphabet of old MS-DOS.

/** Upper half of code page 437 (0x80–0xFF). The lower half is ASCII. */
const CP437_HIGH =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒ' +
  'áíóúñÑªº¿⌐¬½¼¡«»' +
  '░▒▓│┤╡╢╖╕╣║╗╝╜╛┐' +
  '└┴┬├─┼╞╟╚╔╩╦╠═╬╧' +
  '╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀' +
  'αßΓπΣσµτΦΘΩδ∞φε∩' +
  '≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ';

const strictUtf8 = new TextDecoder('utf-8', { fatal: true });

function toBytes(input: string[] | Uint8Array | ArrayLike<number>): Uint8Array {
  if (input instanceof Uint8Array) return input;
  // JSZip hands us either a Uint8Array or an array of char codes depending on
  // the platform support it detected.
  const out = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const v = (input as ArrayLike<number | string>)[i];
    out[i] = typeof v === 'string' ? v.charCodeAt(0) & 0xff : (v as number) & 0xff;
  }
  return out;
}

function decodeCp437(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    out += b < 0x80 ? String.fromCharCode(b) : CP437_HIGH[b - 0x80];
  }
  return out;
}

/** UTF-8 when it is valid, the old DOS table when it is not. */
export function decodeFileName(input: string[] | Uint8Array | ArrayLike<number>): string {
  const bytes = toBytes(input);
  let ascii = true;
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] >= 0x80) {
      ascii = false;
      break;
    }
  }
  if (ascii) return decodeCp437(bytes);
  try {
    return strictUtf8.decode(bytes);
  } catch {
    return decodeCp437(bytes);
  }
}
