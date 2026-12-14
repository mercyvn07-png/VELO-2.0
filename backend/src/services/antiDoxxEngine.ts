import crypto from 'node:crypto';

export interface DoxxPreferencesConfig {
  detectPhones: boolean;
  detectEmails: boolean;
  detectIds: boolean;
  detectAddresses: boolean;
  detectHandlesWorkplace: boolean;
}

export interface DoxxFinding {
  category: 'phone' | 'email' | 'id_number' | 'address_location' | 'handle_workplace';
  reason: string;
  count: number;
}

export interface DoxxScanResult {
  riskScore: number;
  riskLevel: 'low' | 'moderate' | 'high' | 'critical';
  detectedCategories: string[];
  patternFlags: string[];
  findingsExplanation: DoxxFinding[];
  redactedPreview: string;
  hashedTokens: Array<{ category: string; sha256: string }>;
  recommendedActions: string[];
}

function sha256(val: string): string {
  return crypto.createHash('sha256').update(val.trim()).digest('hex');
}

export function analyzeContentExposure(
  rawText: string,
  prefs: DoxxPreferencesConfig
): DoxxScanResult {
  let redacted = rawText;
  const findings: DoxxFinding[] = [];
  const hashedTokens: Array<{ category: string; sha256: string }> = [];
  const detectedSet = new Set<string>();

  const applyRule = (
    enabled: boolean,
    category: DoxxFinding['category'],
    regex: RegExp,
    mask: string,
    reason: string
  ) => {
    if (!enabled) return;
    let count = 0;
    redacted = redacted.replace(regex, (fullMatch, p1?: string, p2?: string) => {
      count += 1;
      const entity = category === 'handle_workplace' && p2 ? p2 : fullMatch;
      hashedTokens.push({ category, sha256: sha256(entity) });
      detectedSet.add(category);
      return category === 'handle_workplace' && p1 ? `${p1}${mask}` : mask;
    });
    if (count > 0) {
      findings.push({ category, reason, count });
    }
  };

  applyRule(
    prefs.detectPhones,
    'phone',
    /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\b[6-9]\d{9}\b|\+\d{1,3}[\s-]?\d{4,5}[\s-]?\d{5,6}/g,
    '[REDACTED_PHONE]',
    'Phone number can enable direct harassment, SIM-swap, or caller-ID lookup.'
  );

  applyRule(
    prefs.detectEmails,
    'email',
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    '[REDACTED_EMAIL]',
    'Personal email exposes linked accounts, breach histories, and phishing vectors.'
  );

  applyRule(
    prefs.detectIds,
    'id_number',
    /\b(?:\d{4}[\s-]?\d{4}[\s-]?\d{4}|[A-Z]{5}\d{4}[A-Z])\b/g,
    '[REDACTED_GOVERNMENT_ID]',
    'Government/identity number pattern (Aadhaar/PAN format) poses severe identity theft risk.'
  );

  applyRule(
    prefs.detectAddresses,
    'address_location',
    /\b(?:No\.?|Flat|Door|House|Plot|Apt)\s*#?\s*\d+[A-Za-z0-9/-]*(?:,\s*[A-Za-z0-9\s.-]{2,35})?\s+(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Nagar|Colony|Cross)\b|\b6\d{5}\b|-?\d{1,2}\.\d{4,},\s*-?\d{1,3}\.\d{4,}/gi,
    '[REDACTED_LOCATION]',
    'Street address, postal PIN code, or GPS coordinates pinpoint physical whereabouts.'
  );

  applyRule(
    prefs.detectHandlesWorkplace,
    'handle_workplace',
    /(^|\s)(@[A-Za-z0-9_]{3,30})\b|\b(?:works? at|studying at|hostel at|office at)\s+[A-Za-z0-9&\s.-]{3,35}/gi,
    '[REDACTED_IDENTIFIER]',
    'Social @handle or workplace/campus cue links online accounts to physical routines.'
  );

  const detectedCategories = Array.from(detectedSet);
  const patternFlags: string[] = [];

  if (detectedSet.has('address_location') && (detectedSet.has('phone') || detectedSet.has('handle_workplace'))) {
    patternFlags.push('Compound Physical-Digital Link: Location details paired with contact/@handle create stalker triangulation risk.');
  }
  if (detectedSet.has('id_number') && (detectedSet.has('phone') || detectedSet.has('email'))) {
    patternFlags.push('Identity Takeover Pattern: Government ID paired with contact credential enables impersonation.');
  }
  if (detectedCategories.length >= 3) {
    patternFlags.push('Multi-Attribute Exposure: 3+ independent identifier classes found in one message.');
  }

  let score = detectedCategories.length * 22 + patternFlags.length * 16;
  if (detectedSet.has('id_number') || detectedSet.has('address_location')) score += 14;
  const riskScore = Math.min(100, score);

  const riskLevel: DoxxScanResult['riskLevel'] =
    riskScore >= 75 ? 'critical' : riskScore >= 45 ? 'high' : riskScore >= 20 ? 'moderate' : 'low';

  const recommendedActions: string[] = [];
  if (riskScore > 0) {
    recommendedActions.push('Copy and share the Redacted Preview instead of raw text.');
  }
  if (detectedSet.has('address_location')) {
    recommendedActions.push('Remove street names, PIN codes, and strip image EXIF metadata before posting.');
  }
  if (patternFlags.length > 0) {
    recommendedActions.push('Break cross-platform handle links and review privacy visibility.');
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push('No sensitive identifiers detected under your current filter categories.');
  }

  return {
    riskScore,
    riskLevel,
    detectedCategories,
    patternFlags,
    findingsExplanation: findings,
    redactedPreview: redacted,
    hashedTokens,
    recommendedActions,
  };
}

export function stripImageMetadata(input: Buffer): { cleaned: Buffer; stripped: boolean } {
  if (input.length < 4) return { cleaned: input, stripped: false };

  if (input[0] === 0xff && input[1] === 0xd8) {
    const chunks: Buffer[] = [input.subarray(0, 2)];
    let offset = 2;
    let stripped = false;
    while (offset + 3 < input.length) {
      if (input[offset] !== 0xff) break;
      const marker = input[offset + 1];
      if (marker === 0xda || marker === 0xd9) {
        chunks.push(input.subarray(offset));
        return { cleaned: Buffer.concat(chunks), stripped };
      }
      const segLength = input.readUInt16BE(offset + 2);
      const nextOffset = offset + 2 + segLength;
      if (segLength < 2 || nextOffset > input.length) break;
      if ((marker >= 0xe1 && marker <= 0xef) || marker === 0xfe) {
        stripped = true;
      } else {
        chunks.push(input.subarray(offset, nextOffset));
      }
      offset = nextOffset;
    }
    chunks.push(input.subarray(offset));
    return { cleaned: Buffer.concat(chunks), stripped };
  }

  if (
    input.length >= 8 &&
    input.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    const chunks: Buffer[] = [input.subarray(0, 8)];
    let offset = 8;
    let stripped = false;
    while (offset + 12 <= input.length) {
      const length = input.readUInt32BE(offset);
      const type = input.subarray(offset + 4, offset + 8).toString('ascii');
      const total = 12 + length;
      if (offset + total > input.length) break;
      if (type === 'eXIf' || type === 'tEXt' || type === 'zTXt' || type === 'iTXt') {
        stripped = true;
      } else {
        chunks.push(input.subarray(offset, offset + total));
      }
      offset += total;
    }
    return { cleaned: Buffer.concat(chunks), stripped };
  }

  return { cleaned: input, stripped: false };
}
