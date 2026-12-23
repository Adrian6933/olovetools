/** Query parameters that only identify the campaign or the person, never the page. */
const TRACKERS = /^(utm_\w+|fbclid|gclid|gbraid|wbraid|dclid|msclkid|yclid|twclid|ttclid|igshid|igsh|si|mc_cid|mc_eid|_hsenc|_hsmi|vero_id|oly_\w+|ref_src|ref_url|mkt_tok|s_cid|spm|scm)$/i;

/** The same link without trackers, or null when there was nothing to remove. */
export function stripTrackers(href: string): string | null {
  try {
    const u = new URL(href);
    const drop = [...u.searchParams.keys()].filter(k => TRACKERS.test(k));
    if (!drop.length) return null;
    drop.forEach(k => u.searchParams.delete(k));
    return u.toString();
  } catch {
    return null;
  }
}
