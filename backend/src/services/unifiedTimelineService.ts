import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/database.js';

export type ThreatSourceModule = 'biometric_sos' | 'mesh_network' | 'anti_doxx' | 'ai_harassment';
export type ThreatSeverity = 'info' | 'low' | 'moderate' | 'high' | 'critical';

export function recordUnifiedThreatEvent(
  userId: string,
  input: {
    sourceModule: ThreatSourceModule;
    severity: ThreatSeverity;
    title: string;
    summary: string;
    recommendedAction: string;
    targetRoute: string;
    metadata?: Record<string, unknown>;
  }
): string {
  const db = getDb();
  const id = uuidv4();
  db.prepare(`
    INSERT INTO unified_threat_events
      (id, user_id, source_module, severity, title, summary, recommended_action, target_route, metadata_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    userId,
    input.sourceModule,
    input.severity,
    input.title,
    input.summary,
    input.recommendedAction,
    input.targetRoute,
    JSON.stringify(input.metadata || {})
  );
  return id;
}
