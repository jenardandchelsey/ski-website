// Confirmed unsolicited sales submissions. Enforce before processing quote files or email.
const BLOCKED_EMAILS = new Set(['connor@automaxrevenue.com', 'kenneth.cruz@team.cobbleridge.co', 'admin21008300@zenvobirdteam.com']);
const BLOCKED_DOMAINS = new Set(['automaxrevenue.com', 'cobbleridge.co', 'zenvobirdteam.com', 'zenvobird.com']);
const BLOCKED_PHONES = new Set(['4786062782', '6074639525', '9177687952']);

// Match complete campaign link hostnames, including subdomains, even if contact details change.
export function hasBlockedQuoteLink(details) {
  const links = String(details || '').match(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi) || [];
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
