import { EN, type TranslationKey } from './en';
import { TA } from './ta';

export type Lang = 'en' | 'ta';

export const TRANSLATIONS: Record<Lang, Record<TranslationKey, string>> = {
  en: EN,
  ta: TA,
};

const ENUM_LABELS: Record<Lang, Record<string, string>> = {
  en: {
    active: 'Active',
    resolved: 'Resolved',
    escalated_silent_duress: 'CRITICAL (Silent Duress)',
    duress_escalated: 'CRITICAL (Silent Duress)',
    cancelled_by_user: 'Cancelled Safely',
    low: 'Low',
    moderate: 'Moderate',
    elevated: 'Elevated',
    critical: 'Critical',
    primary: 'Primary',
    secondary: 'Secondary',
    pending: 'Pending',
    delivered_simulated: 'Simulated Delivery',
    acknowledged: 'Acknowledged',
    failed: 'Failed',
    safe: 'Safe / Contextual',
    joke_banter: 'Joke / Banter (Allowed)',
    disagreement: 'Polite Disagreement',
    mild_offensive: 'Mildly Offensive',
    suspected_harassment: 'Suspected Harassment',
    targeted_harassment: 'Targeted Harassment',
    threat: 'Threat / Coercion',
    high_risk_threat: 'High-Risk Threat',
    flagged: 'Flagged',
    hidden: 'Hidden',
    under_review: 'Under Review',
    restored_false_positive: 'Restored (False Positive)',
    confirmed_abuse: 'Confirmed Abuse',
    queued: 'Offline Queued',
    relayed_p2p: 'Relayed via Local P2P',
    delivered_gateway: 'Delivered to Gateway',
    biometric_sos: 'Biometric SOS',
    mesh_network: 'Mesh Network',
    anti_doxx: 'Anti-Doxxing',
    harassment_filter: 'AI Protection',
    ai_harassment: 'AI Protection',
    high: 'High',
    info: 'Info',
    online: 'Online',
    delayed: 'Delayed',
    unavailable: 'Unavailable',
    current: 'Live / Current',
  },
  ta: {
    active: 'செயலில்',
    resolved: 'தீர்க்கப்பட்டது',
    escalated_silent_duress: 'மிக அவசரம் (ரகசிய Duress)',
    duress_escalated: 'மிக அவசரம் (ரகசிய Duress)',
    cancelled_by_user: 'பாதுகாப்பாக ரத்து',
    low: 'குறைவு',
    moderate: 'மிதமானது',
    elevated: 'உயர்ந்தது',
    critical: 'மிக அவசரம்',
    primary: 'முதன்மை',
    secondary: 'இரண்டாம் நிலை',
    pending: 'நிலுவையில்',
    delivered_simulated: 'மாதிரி அனுப்புதல்',
    acknowledged: 'ஏற்கப்பட்டது',
    failed: 'தோல்வி',
    safe: 'பாதுகாப்பானது / சூழல் இயல்பு',
    joke_banter: 'நகைச்சுவை (அனுமதிக்கப்பட்டது)',
    disagreement: 'நாகரிகமான கருத்து வேறுபாடு',
    mild_offensive: 'லேசான புண்படுத்தும் சொல்',
    suspected_harassment: 'தொல்லை சந்தேகம்',
    targeted_harassment: 'இலக்கு வைக்கப்பட்ட தொல்லை',
    threat: 'மிரட்டல் / வற்புறுத்தல்',
    high_risk_threat: 'அதிக அபாய மிரட்டல்',
    flagged: 'கொடியிடப்பட்டது',
    hidden: 'மறைக்கப்பட்டது',
    under_review: 'மதிப்பாய்வில்',
    restored_false_positive: 'மீட்டெடுக்கப்பட்டது (தவறான கொடி)',
    confirmed_abuse: 'உறுதிப்படுத்தப்பட்ட தொல்லை',
    queued: 'ஆஃப்லைன் வரிசையில்',
    relayed_p2p: 'உள்ளூர் P2P வழியே அனுப்பப்பட்டது',
    delivered_gateway: 'சர்வர் வழியே சேர்க்கப்பட்டது',
    biometric_sos: 'பயோமெட்ரிக் SOS',
    mesh_network: 'மெஷ் வலையமைப்பு',
    anti_doxx: 'Anti-Doxxing',
    harassment_filter: 'AI பாதுகாப்பு',
    ai_harassment: 'AI பாதுகாப்பு',
    high: 'அதிகம்',
    info: 'தகவல்',
    online: 'இணையம் இணைப்பில்',
    delayed: 'தாமதமானது',
    unavailable: 'கிடைக்கவில்லை',
    current: 'நேரலை',
  },
};

export function t(lang: Lang, key: TranslationKey | string, vars?: Record<string, string | number>): string {
  const dict = TRANSLATIONS[lang] as Record<string, string>;
  let value = dict[key] ?? (TRANSLATIONS.en as Record<string, string>)[key] ?? String(key);
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      value = value.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v));
    }
  }
  return value;
}

export function tEnum(lang: Lang, raw?: string | null): string {
  if (!raw) return '—';
  const normalized = raw.toLowerCase();
  return ENUM_LABELS[lang]?.[normalized] || ENUM_LABELS.en[normalized] || raw.replace(/_/g, ' ');
}
