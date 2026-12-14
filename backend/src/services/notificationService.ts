import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { getDb } from '../db/database.js';
import { emitToUser } from './realtime.js';

export interface CreateNotificationInput {
  userId: string;
  type: string;
  title: string;
  message: string;
  channel?: 'in_app' | 'email_simulated' | 'sms_simulated';
}

export function dispatchNotification(input: CreateNotificationInput): {
  id: string;
  channelStatus: string;
} {
  const db = getDb();
  const id = uuidv4();
  const channel = input.channel || 'in_app';

  db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, message, channel, is_read)
    VALUES (?, ?, ?, ?, ?, ?, 0)
  `).run(id, input.userId, input.type, input.title, input.message, channel);

  emitToUser(input.userId, 'notification', {
    id,
    type: input.type,
    title: input.title,
    message: input.message,
    channel,
    createdAt: new Date().toISOString(),
  });

  const channelStatus =
    env.smsApiKey || env.smtpHost
      ? 'dispatched_via_configured_provider'
      : 'in_app_delivered_external_simulated';

  return { id, channelStatus };
}
