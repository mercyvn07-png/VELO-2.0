export type DistressSignalType =
  | 'manual_sos'
  | 'motion_shake_burst'
  | 'webauthn_verified_panic'
  | 'sustained_inactivity'
  | 'demo_stress_variance';

export interface AdaptiveAssessmentInput {
  signals: DistressSignalType[];
  requiredSignalCount: number;
  responseContext: 'standard' | 'silent_discreet' | 'high_alert';
  manualOverride?: boolean;
}

export interface AdaptiveAssessmentResult {
  triggerRecommended: boolean;
  requiresConfirmation: boolean;
  signalCount: number;
  requiredSignalCount: number;
  assessedSeverity: 'HIGH' | 'CRITICAL';
  explanation: string[];
  scientificLimitationNotice: string;
}

const SIGNAL_DESCRIPTIONS: Record<DistressSignalType, string> = {
  manual_sos: 'Explicit user SOS hold/trigger confirmation.',
  motion_shake_burst: 'Rapid device accelerometer shake/impact burst detected.',
  webauthn_verified_panic: 'Explicit biometric WebAuthn user gesture received.',
  sustained_inactivity: 'Missed biometric/safety check-in window.',
  demo_stress_variance: 'Interactive demo sensor: simulated pulse/stress elevation (demonstration only).',
};

export function assessAdaptiveDistress(input: AdaptiveAssessmentInput): AdaptiveAssessmentResult {
  const uniqueSignals = Array.from(new Set(input.signals));
  const signalCount = uniqueSignals.length;
  const threshold = Math.max(1, Math.min(4, input.requiredSignalCount));
  const isManual = Boolean(input.manualOverride || uniqueSignals.includes('manual_sos'));
  const thresholdMet = isManual || signalCount >= threshold;

  const explanation = uniqueSignals.map((sig) => SIGNAL_DESCRIPTIONS[sig]);
  if (!thresholdMet) {
    explanation.push(
      `Collected ${signalCount} of ${threshold} required corroborating signals — prompting user confirmation to avoid false alarm.`
    );
  } else {
    explanation.push(
      `Multi-signal threshold satisfied (${signalCount}/${threshold}); escalating using ${input.responseContext} workflow.`
    );
  }

  return {
    triggerRecommended: thresholdMet,
    requiresConfirmation: !isManual && thresholdMet,
    signalCount,
    requiredSignalCount: threshold,
    assessedSeverity:
      input.responseContext === 'high_alert' || signalCount >= 3 ? 'CRITICAL' : 'HIGH',
    explanation,
    scientificLimitationNotice:
      'Important: Standard fingerprints, facial recognition, and consumer heart-rate sensors cannot independently determine danger or replace explicit human confirmation.',
  };
}
