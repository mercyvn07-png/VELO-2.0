import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, type AuthedRequest } from '../middleware/auth.js';
import { classifyHarassmentText } from '../services/harassmentFilterEngine.js';
import { recordUnifiedThreatEvent } from '../services/unifiedTimelineService.js';

const router = Router();

function getUserFilterPrefs(userId: string) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM harassment_preferences WHERE user_id = ?').get(userId) as
    | { filter_mode: 'hide' | 'highlight' | 'review'; sensitivity: 'relaxed' | 'balanced' | 'strict'; enable_tamil: number; enable_english: number }
    | undefined;
  return {
    filterMode: row?.filter_mode || 'highlight',
    sensitivity: row?.sensitivity || 'balanced',
    enableTamil: row ? Boolean(row.enable_tamil) : true,
    enableEnglish: row ? Boolean(row.enable_english) : true,
  };
}

router.get('/preferences', authenticate, (req: AuthedRequest, res) => {
  res.json({ preferences: getUserFilterPrefs(req.user!.id) });
});

const prefsSchema = z.object({
  filterMode: z.enum(['hide', 'highlight', 'review']),
  sensitivity: z.enum(['relaxed', 'balanced', 'strict']),
  enableTamil: z.boolean().default(true),
  enableEnglish: z.boolean().default(true),
});

router.put('/preferences', authenticate, (req: AuthedRequest, res) => {
  const parsed = prefsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid harassment filtering preferences' });
    return;
  }
  const d = parsed.data;
  const db = getDb();
  db.prepare(`
    INSERT INTO harassment_preferences (user_id, filter_mode, sensitivity, enable_tamil, enable_english, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      filter_mode = excluded.filter_mode,
      sensitivity = excluded.sensitivity,
      enable_tamil = excluded.enable_tamil,
      enable_english = excluded.enable_english,
      updated_at = datetime('now')
  `).run(req.user!.id, d.filterMode, d.sensitivity, d.enableTamil ? 1 : 0, d.enableEnglish ? 1 : 0);
  res.json({ preferences: d });
});

const analyzeSchema = z.object({
  messageText: z.string().min(2).max(3000),
  senderAlias: z.string().min(1).max(80).default('Unknown Sender'),
  channelLabel: z.string().min(2).max(60).default('Direct Message'),
});

router.post('/analyze', authenticate, (req: AuthedRequest, res) => {
  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide messageText to classify' });
    return;
  }

  const d = parsed.data;
  const db = getDb();
  const prefs = getUserFilterPrefs(req.user!.id);

  const priorCountRow = db
    .prepare('SELECT COUNT(*) as cnt FROM harassment_messages WHERE user_id = ? AND lower(sender_alias) = lower(?)')
    .get(req.user!.id, d.senderAlias) as { cnt: number };

  const result = classifyHarassmentText({
    text: d.messageText,
    senderAlias: d.senderAlias,
    priorFromSameSenderCount: priorCountRow.cnt || 0,
    filterMode: prefs.filterMode,
    sensitivity: prefs.sensitivity,
  });

  const id = uuidv4();
  db.prepare(`
    INSERT INTO harassment_messages
      (id, user_id, sender_alias, channel_label, language_detected, message_text, classification, confidence_score, risk_level, repeat_pattern_count, explanation_reasons_json, filter_action_applied)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.user!.id,
    d.senderAlias,
    d.channelLabel,
    result.languageDetected,
    d.messageText,
    result.classification,
    result.confidenceScore,
    result.riskLevel,
    result.repeatPatternCount,
    JSON.stringify(result.explanationReasons),
    result.recommendedFilterAction
  );

  if (result.riskLevel === 'high' || result.riskLevel === 'critical' || result.riskLevel === 'moderate') {
    recordUnifiedThreatEvent(req.user!.id, {
      sourceModule: 'ai_harassment',
      severity: result.riskLevel === 'critical' ? 'critical' : result.riskLevel === 'high' ? 'high' : 'moderate',
      title: `AI Filter: ${result.classification.replace(/_/g, ' ')} (${d.senderAlias})`,
      summary: result.explanationReasons[0] || 'Contextual harassment signal detected.',
      recommendedAction: `Action applied: ${result.recommendedFilterAction}. Review or restore false positives in AI Protection.`,
      targetRoute: '/app/ai-filter',
      metadata: { messageId: id, classification: result.classification },
    });
  }

  logAudit(req.user!.id, req.user!.role, 'HARASSMENT_MESSAGE_ANALYZED', 'harassment_message', id, {
    classification: result.classification,
    riskLevel: result.riskLevel,
  });

  const saved = db.prepare('SELECT * FROM harassment_messages WHERE id = ?').get(id);
  res.status(201).json({ message: saved, analysis: result });
});

router.get('/messages', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const messages = db
    .prepare('SELECT * FROM harassment_messages WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(req.user!.id);
  res.json({ messages });
});

const feedbackSchema = z.object({
  userFeedback: z.enum(['confirmed_abuse', 'false_positive_restored', 'appealed']),
  appealNote: z.string().max(400).optional(),
});

router.post('/messages/:id/feedback', authenticate, (req: AuthedRequest, res) => {
  const parsed = feedbackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid feedback selection' });
    return;
  }
  const db = getDb();
  const d = parsed.data;
  const nextFilterAction = d.userFeedback === 'false_positive_restored' ? 'none' : undefined;

  if (nextFilterAction) {
    db.prepare(
      'UPDATE harassment_messages SET user_feedback = ?, filter_action_applied = ?, appeal_note = ? WHERE id = ? AND user_id = ?'
    ).run(d.userFeedback, nextFilterAction, d.appealNote || 'Restored as false positive by user', req.params.id, req.user!.id);
  } else {
    db.prepare(
      'UPDATE harassment_messages SET user_feedback = ?, appeal_note = ? WHERE id = ? AND user_id = ?'
    ).run(d.userFeedback, d.appealNote || null, req.params.id, req.user!.id);
  }

  logAudit(req.user!.id, req.user!.role, 'HARASSMENT_FEEDBACK_RECORDED', 'harassment_message', String(req.params.id), {
    userFeedback: d.userFeedback,
  });
  res.json({ updated: true, userFeedback: d.userFeedback });
});

export default router;
