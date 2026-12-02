// Search preferences are not application answers. Never infer permission to
// work from a country, a visa name, or a listing's use of the word "sponsor".
export const studentSearchKeys = ['internationalStudentMode', 'targetWorkCountry', 'sponsorshipNeed', 'usTrainingInterest']
export const sponsorshipOptions = {
  unknown: 'Still figuring this out',
  none: 'I do not need sponsorship',
  now: 'I need sponsorship to start',
  future: 'I will need sponsorship later',
}

export const defaultWorkCountry = 'United States'
export const trainingOptions = {
  cpt: 'Curricular Practical Training (CPT)',
  opt: 'Optional Practical Training (OPT)',
  stemOpt: 'STEM OPT extension',
  unsure: 'I’m unsure',
}

export function isUSWorkCountry(country) {
  const name = country.trim().toLowerCase().replaceAll('.', '')
  return !name || ['us', 'usa', 'united states', 'united states of america'].includes(name)
}

export function studentSearch(profile) {
  if (profile?.internationalStudentMode !== true) return null
  const country = typeof profile.targetWorkCountry === 'string' && profile.targetWorkCountry.trim().slice(0, 100)
  return {
    targetWorkCountry: country || defaultWorkCountry,
    ...(isUSWorkCountry(country || '') && Object.hasOwn(trainingOptions, profile.usTrainingInterest) &&
      { usTrainingInterest: profile.usTrainingInterest }),
    sponsorshipNeed: Object.hasOwn(sponsorshipOptions, profile.sponsorshipNeed) ? profile.sponsorshipNeed : 'unknown',
  }
}

// Surface the source wording for human review, including restrictions and
// questions. A snippet can never establish the applicant's eligibility.
export function policyExcerpt(text) {
  if (typeof text !== 'string') return ''
  const policy = /\b(?:sponsorship|sponsor(?:s|ed|ing)? (?:an? |work |employment )?visas?|visa support|work (?:authori[sz]ation|permits?)|authori[sz]ed to work|right to work|student visas?|international students?|citizen(?:ship|s)?|permanent residen(?:ce|cy|ts?)|green cards?|U\.?S\.? persons?|export[- ]control(?:s|led)?|ITAR|security clearance|E[- ]?Verify|H[- ]?1B|CPT|STEM OPT|(?:Curricular|Optional) Practical Training)\b/i
  // Keep U.S. with the words that follow it. Preserve qualifications beside
  // short policy statements so a conditional offer does not rank as a clear yes.
  const parts = text.split(/(?<!\b[A-Za-z]\.)(?<=[.!?])\s+|[\r\n]+/)
  const excerpts = []
  let collecting = false
  for (const part of parts) {
    collecting = policy.test(part) || /\bOPT\b/.test(part) ||
      (collecting && /^(?:only|except|however|unless|but|subject to|for (?:current|existing)|transfers? only)\b/i.test(part.trim()))
    if (collecting) excerpts.push(part.trim())
  }
  return excerpts.join(' ')
}

// Conservative ordering hints only. Keep every role, including those with no
// wording. Ambiguous prose stays in source order for an employer check.
export function sponsorshipOrder(wording, need) {
  if (!wording || !['now', 'future'].includes(need)) return 0
  if (/^(?:visa |employer )?sponsorship:\s*yes[.!]?$/i.test(wording)) return -1
  if (/^(?:visa |employer )?sponsorship:\s*no[.!]?$/i.test(wording)) return 1
  if (/^(?:we (?:offer|provide) (?:work )?visa sponsorship|visa sponsorship is available)(?: for this (?:role|position))?[.!]?$/i.test(wording)) return -1
  if (/^(?:we (?:do not|cannot) (?:offer|provide) (?:work )?visa sponsorship|visa sponsorship is (?:unavailable|not available))(?: for this (?:role|position))?[.!]?$/i.test(wording)) return 1
  return 0
}
