export type HarassmentClass =
  | 'safe'
  | 'joke_banter'
  | 'disagreement'
  | 'suspected_harassment'
  | 'targeted_harassment'
  | 'threat';

export interface HarassmentAnalysis {
  languageDetected: 'en' | 'ta' | 'mixed';
  classification: HarassmentClass;
  confidenceScore: number;
  riskLevel: 'none' | 'low' | 'moderate' | 'high' | 'critical';
  repeatPatternCount: number;
  explanationReasons: string[];
  recommendedFilterAction: 'none' | 'hide' | 'highlight' | 'review';
}

export function classifyHarassmentText(params: {
  text: string;
  senderAlias: string;
  priorFromSameSenderCount: number;
  filterMode: 'hide' | 'highlight' | 'review';
  sensitivity: 'relaxed' | 'balanced' | 'strict';
}): HarassmentAnalysis {
  const { text, priorFromSameSenderCount, filterMode, sensitivity } = params;
  const hasTamilChars = /[\u0B80-\u0BFF]/.test(text);
  const hasLatinChars = /[A-Za-z]/.test(text);
  const languageDetected: 'en' | 'ta' | 'mixed' =
    hasTamilChars && hasLatinChars ? 'mixed' : hasTamilChars ? 'ta' : 'en';

  const lower = text.toLowerCase();
  const reasons: string[] = [];

  // Contextual dampeners: banter, idiom, polite disagreement, or quoted incident reporting
  const banterMatches = /(haha|lol|lmao|jk|just kidding|killed it at|crush(ed)? it|friendly banter|சும்மா|நகைச்சுவை|விளையாட்டாக)/i.test(text);
  const disagreementMatches = /(i disagree|respectfully|in my opinion|not fair policy|கருத்து வேறுபாடு|என் கருத்து)/i.test(text);

  // Severe threat / coercion / doxx-blackmail signals (EN + TA)
  const threatPatterns = [
    /(kill you|hurt you|acid|wait outside|know where you live|follow you home|ruin your life|you will regret it)/i,
    /(leak your (photo|photos|pic|video|number)|expose your address|pay up or else)/i,
    /(கொன்றுவேன்|வீடு தெரியும்|உன் வீட்டுக்கு|வீட்டுக்கு வரவா|புகைப்படத்தை வெளியிடுவேன்|பின்தொடர்வேன்|அசிங்கப்படுத்துவேன்|அசிங்கமா போயிடும்)/,
  ];
  const hasThreat = threatPatterns.some((rx) => rx.test(text));

  // Targeted harassment / sexualized / abusive intimidation (EN + TA)
  const harassmentPatterns = [
    /(slut|whore|bitch|send nudes|ugly pig|stupid woman|shut up woman|nobody asked you|worthless)/i,
    /(stop blocking me or|reply to me right now|watch your back)/i,
    /(தேவடியாள்|வேசி|அசிங்கம் பிடித்த|மூடு வாயை|பதில் சொல்லு இல்லனா|அமைதியா இரு இல்லனா|தொல்லை)/,
  ];
  const hasHarassmentCue = harassmentPatterns.some((rx) => rx.test(text));

  // Mild idiomatic phrasing ("kill" in benign phrase etc.) shouldn't trigger harassment when banter/disagreement present
  const onlyBenignDisagreement = disagreementMatches && !hasThreat && !hasHarassmentCue;
  const onlyPlayfulBanter = banterMatches && !hasThreat && !/(send nudes|leak your|where you live|கொன்றுவேன்|புகைப்படத்தை)/i.test(text);

  const repeatCount = priorFromSameSenderCount + 1;
  let classification: HarassmentClass = 'safe';
  let confidenceScore = 0.78;
  let riskLevel: HarassmentAnalysis['riskLevel'] = 'none';

  if (hasThreat) {
    classification = 'threat';
    confidenceScore = 0.89;
    riskLevel = 'critical';
    reasons.push('Matched explicit physical harm, stalking, or blackmail/doxxing threat phrasing.');
  } else if (onlyBenignDisagreement) {
    classification = 'disagreement';
    confidenceScore = 0.82;
    riskLevel = 'none';
    reasons.push('Contextual analysis detected policy/opinion disagreement without personal abuse.');
  } else if (onlyPlayfulBanter) {
    classification = 'joke_banter';
    confidenceScore = 0.74;
    riskLevel = 'low';
    reasons.push('Informal banter or congratulatory idiom detected; kept visible to avoid false positive.');
  } else if (hasHarassmentCue) {
    if (repeatCount >= 2 || sensitivity === 'strict') {
      classification = 'targeted_harassment';
      confidenceScore = 0.84;
      riskLevel = 'high';
      reasons.push('Detected abusive/coercive language targeting the recipient.');
    } else {
      classification = 'suspected_harassment';
      confidenceScore = 0.68;
      riskLevel = 'moderate';
      reasons.push('Potentially abusive phrasing flagged as suspected harassment pending user confirmation.');
    }
  } else if (repeatCount >= 3 && /(why aren't you replying|answer me|hello\?\?|பதில்|ஏன் பேச மாட்டேங்கிற)/.test(lower)) {
    classification = 'suspected_harassment';
    confidenceScore = 0.64;
    riskLevel = 'moderate';
    reasons.push(`Repeated intrusive contact (${repeatCount} messages from same sender) flagged for review.`);
  } else {
    reasons.push('No threatening or targeted harassment patterns detected in message context.');
  }

  if (repeatCount >= 2 && (classification === 'suspected_harassment' || classification === 'targeted_harassment' || classification === 'threat')) {
    reasons.push(`Repeated interaction pattern: message #${repeatCount} from "${params.senderAlias}".`);
  }

  reasons.push('Disclaimer: Automated contextual classification is not 100% accurate; you can restore false positives anytime.');

  const isFlagged =
    classification === 'suspected_harassment' ||
    classification === 'targeted_harassment' ||
    classification === 'threat';

  return {
    languageDetected,
    classification,
    confidenceScore,
    riskLevel,
    repeatPatternCount: repeatCount,
    explanationReasons: reasons,
    recommendedFilterAction: isFlagged ? filterMode : 'none',
  };
}
