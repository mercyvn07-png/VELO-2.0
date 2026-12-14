import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, type AuthedRequest } from '../middleware/auth.js';
import { analyzeContentExposure, stripImageMetadata, type DoxxPreferencesConfig } from '../services/antiDoxxEngine.js';
import { recordUnifiedThreatEvent } from '../services/unifiedTimelineService.js';

const router = Router();

function getUserDoxxPrefs(userId: string): DoxxPreferencesConfig {
  const db = getDb();
  const row = db.prepare('SELECT * FROM doxxing_preferences WHERE user_id = ?').get(userId) as
    | Record<string, number>
    | undefined;
  return {
    detectPhones: row ? Boolean(row.detect_phones) : true,
    detectEmails: row ? Boolean(row.detect_emails) : true,
    detectIds: row ? Boolean(row.detect_ids) : true,
    detectAddresses: row ? Boolean(row.detect_addresses) : true,
    detectHandlesWorkplace: row ? Boolean(row.detect_handles_workplace) : true,
  };
}

router.get('/preferences', authenticate, (req: AuthedRequest, res) => {
  res.json({ preferences: getUserDoxxPrefs(req.user!.id) });
});

const prefsSchema = z.object({
  detectPhones: z.boolean(),
  detectEmails: z.boolean(),
  detectIds: z.boolean(),
  detectAddresses: z.boolean(),
  detectHandlesWorkplace: z.boolean(),
});

router.put('/preferences', authenticate, (req: AuthedRequest, res) => {
  const parsed = prefsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid anti-doxxing preference settings' });
    return;
  }
  const d = parsed.data;
  const db = getDb();
  db.prepare(`
    INSERT INTO doxxing_preferences (user_id, detect_phones, detect_emails, detect_ids, detect_addresses, detect_handles_workplace, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      detect_phones = excluded.detect_phones,
      detect_emails = excluded.detect_emails,
      detect_ids = excluded.detect_ids,
      detect_addresses = excluded.detect_addresses,
      detect_handles_workplace = excluded.detect_handles_workplace,
      updated_at = datetime('now')
  `).run(
    req.user!.id,
    d.detectPhones ? 1 : 0,
    d.detectEmails ? 1 : 0,
    d.detectIds ? 1 : 0,
    d.detectAddresses ? 1 : 0,
    d.detectHandlesWorkplace ? 1 : 0
  );
  res.json({ preferences: d });
});

const scanSchema = z.object({
  content: z.string().min(3).max(5000),
  sourceLabel: z.string().min(2).max(100).default('Manual Content Check'),
  imageBase64: z.string().optional(),
  saveToHistory: z.boolean().default(true),
});

router.post('/scan', authenticate, (req: AuthedRequest, res) => {
  const parsed = scanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide content text (min 3 chars) to scan' });
    return;
  }

  const d = parsed.data;
  const prefs = getUserDoxxPrefs(req.user!.id);
  const analysis = analyzeContentExposure(d.content, prefs);

  let exifStripped = false;
  let cleanedImageBase64: string | undefined;
  if (d.imageBase64) {
    const rawB64 = d.imageBase64.replace(/^data:image\/\w+;base64,/, '');
    const strippedResult = stripImageMetadata(Buffer.from(rawB64, 'base64'));
    exifStripped = strippedResult.stripped;
    cleanedImageBase64 = strippedResult.cleaned.toString('base64');
  }

  let scanId: string | null = null;
  if (d.saveToHistory) {
    const db = getDb();
    scanId = uuidv4();
    db.prepare(`
      INSERT INTO doxxing_scans
        (id, user_id, source_label, risk_score, risk_level, detected_categories_json, pattern_flags_json, findings_explanation_json, redacted_preview, hashed_tokens_json, exif_stripped, recommended_actions_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      scanId,
      req.user!.id,
      d.sourceLabel,
      analysis.riskScore,
      analysis.riskLevel,
      JSON.stringify(analysis.detectedCategories),
      JSON.stringify(analysis.patternFlags),
      JSON.stringify(analysis.findingsExplanation),
      analysis.redactedPreview,
      JSON.stringify(analysis.hashedTokens),
      exifStripped ? 1 : 0,
      JSON.stringify(analysis.recommendedActions)
    );

    if (analysis.riskScore >= 20) {
      recordUnifiedThreatEvent(req.user!.id, {
        sourceModule: 'anti_doxx',
        severity: analysis.riskLevel === 'critical' ? 'critical' : analysis.riskLevel === 'high' ? 'high' : 'moderate',
        title: `PII Exposure Alert (${d.sourceLabel})`,
        summary: `Risk ${analysis.riskScore}/100 • Categories: ${analysis.detectedCategories.join(', ')}.`,
        recommendedAction: analysis.recommendedActions[0] || 'Review and apply suggested redaction.',
        targetRoute: '/app/privacy-doxx',
        metadata: { scanId, riskScore: analysis.riskScore },
      });
    }

    logAudit(req.user!.id, req.user!.role, 'ANTIDOXX_SCAN_SAVED', 'doxxing_scan', scanId, {
      riskScore: analysis.riskScore,
      tokenCount: analysis.hashedTokens.length,
    });
  }

  res.json({
    scanId,
    analysis,
    exifStripped,
    cleanedImageBase64,
  });
});

router.get('/scans', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const scans = db
    .prepare('SELECT * FROM doxxing_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.user!.id);
  res.json({ scans });
});

router.post('/scans/:id/report', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare("UPDATE doxxing_scans SET review_status = 'reported' WHERE id = ? AND user_id = ?").run(
    req.params.id,
    req.user!.id
  );
  res.json({ updated: true, reviewStatus: 'reported' });
});

router.delete('/scans/:id', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare('DELETE FROM doxxing_scans WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  res.json({ deleted: true });
});

export default router;
