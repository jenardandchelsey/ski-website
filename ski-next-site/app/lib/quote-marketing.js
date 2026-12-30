// Require both a sales approach and an offered business service. A customer's
// mention of SEO, financing, software, or their own occupation is not enough.
export function isMarketingQuote(details) {
  const text = String(details || '').normalize('NFKC').toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ');
  const selling = /\b(?:we|i|our (?:team|company|agency)) (?:(?:can|could|will|would like to|want to) )?(?:specialize in|offer|provide(?! (?:the |our |my )?(?:plans|photos|measurements|drawings))|help|generate|deliver|boost|improve|increase|grow|rank)\b|\b(?:are you interested in|would you be interested in)(?! (?:quoting|installing|a quote))\b|\b(?:let us help|try (?:it |our .{0,40})?free|book a (?:free )?(?:demo|discovery call)|plans start at|meet our platform)\b/;
  const service = /\b(?:seo|search engine optimi[sz]ation|backlinks?|link building|website (?:design|redesign|development)|web (?:design|development)|digital marketing|lead generation|appointment setting|social media (?:marketing|management)|google (?:ads|rankings)|rank (?:your|higher)|grow your business|generate (?:more |qualified )?leads|(?:find|discover|attract|get|bring you|deliver|provide) (?:new |more |qualified |potential )?(?:customers|leads)|track competitors)\b/;
  // Do not combine a customer's occupation in one sentence with an unrelated
  // offer to send plans in another. Product pitches may put their pricing next
  // to the service description, so recognize explicit trial/pricing language too.
  const salesPitch = text.split(/[.!?;]/).some((sentence) => selling.test(sentence) && service.test(sentence));
  const productPitch = /\b(?:plans start at|try it free for \d+ days)\b/.test(text) && service.test(text);
  // Referral-style website pitches can avoid first-person selling language.
  // Require the website, offer, and payment language together, rather than
  // rejecting a customer's ordinary mention of a website or payment plan.
  const websitePaymentPitch = /\b(?:websites?|the site)\b/.test(text) &&
    /\b(?:pick|choose|get) a new (?:design|website|site) before (?:they|you) pay\b/.test(text) &&
    /\b(?:no setup fee|\d+ (?:monthly )?payments)\b/.test(text);
  const investmentPitch = /\b(?:my partners and i|we|our (?:firm|fund|team))\b.{0,100}\b(?:interested in|looking to|want to)\b.{0,70}\b(?:backing|acquiring|buying|investing in)\b.{0,80}\b(?:your (?:business|company)|kitchen remodelers|contractors|remodeling (?:businesses|companies))\b/.test(text);
  return salesPitch || productPitch || websitePaymentPitch || investmentPitch;
}
