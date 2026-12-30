// Confirmed unsolicited sales submissions. Enforce before processing quote files or email.
const BLOCKED_EMAILS = new Set(['connor@automaxrevenue.com', 'kenneth.cruz@team.cobbleridge.co', 'admin21008300@zenvobirdteam.com']);
const BLOCKED_DOMAINS = new Set(['automaxrevenue.com', 'cobbleridge.co', 'zenvobirdteam.com', 'zenvobird.com', 'websitedesignernearmenow.com']);
const BLOCKED_PHONES = new Set(['4786062782', '6074639525', '9177687952']);

// Match complete campaign link hostnames, including subdomains, even if contact details change.
export function hasBlockedQuoteLink(details) {
  const text = String(details || '');
  const urlPattern = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
  const links = text.match(urlPattern) || [];
  // Plain hostnames are also used in pitches. Remove complete URLs first so a
  // campaign name inside an unrelated URL's path or query is not a match.
  const plainText = text.replace(urlPattern, ' ');
  for (const match of plainText.matchAll(/(?:^|[\s(<])((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63})(?=$|[\s/:),.!?;>])/gi)) {
    links.push(`https://${match[1]}`);
  }
  return links.some((link) => {
    try {
      const host = new URL(/^www\./i.test(link) ? `https://${link}` : link).hostname.toLowerCase().replace(/\.$/, '');
      return [...BLOCKED_DOMAINS].some((domain) => host === domain || host.endsWith(`.${domain}`));
    } catch { return false; }
  });
}

export function isBlockedQuoteContact({ email, phone }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const domain = normalizedEmail.slice(normalizedEmail.lastIndexOf('@') + 1);
  if (BLOCKED_EMAILS.has(normalizedEmail)) return true;
  for (const blockedDomain of BLOCKED_DOMAINS) {
    if (domain === blockedDomain || domain.endsWith(`.${blockedDomain}`)) return true;
  }

  const digits = String(phone || '').replace(/(?:ext\.?|extension|x|#)\s*\d+\s*$/i, '').replace(/\D/g, '');
  const normalizedPhone = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  return BLOCKED_PHONES.has(normalizedPhone);
}
