import { copyText as write } from '../../lib/clipboard';

/** Copies and says whether it worked, so callers can show the right toast. */
export async function copyText(text: string): Promise<boolean> {
  try { await write(text); return true; } catch { return false; }
}
