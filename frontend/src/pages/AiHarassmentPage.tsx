import { AlertTriangle, CheckCircle2, Eye, EyeOff, MessageSquareWarning, RotateCcw, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IntegrationBadge, SeverityBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

export function AiHarassmentPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);

  const [prefs, setPrefs] = useState({
    filterMode: 'highlight' as 'hide' | 'highlight' | 'review',
    sensitivity: 'balanced' as 'relaxed' | 'balanced' | 'strict',
    enableTamil: true,
    enableEnglish: true,
  });
  const [senderAlias, setSenderAlias] = useState('@anon_dm_88');
  const [channelLabel, setChannelLabel] = useState('Direct Message');
  const [messageText, setMessageText] = useState('Haha bro you killed that presentation 😂 seriously dead!');
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const loadHarassment = async () => {
    try {
      const [pRes, mRes] = await Promise.all([
        apiRequest<{ preferences: typeof prefs }>('/harassment/preferences'),
        apiRequest<{ messages: any[] }>('/harassment/messages'),
      ]);
      if (pRes.preferences) setPrefs(pRes.preferences);
      setMessages(mRes.messages || []);
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadHarassment();
  }, []);

  const handleSavePrefs = async (next: typeof prefs) => {
    setPrefs(next);
    await apiRequest('/harassment/preferences', {
      method: 'PUT',
      body: JSON.stringify(next),
    });
    setFeedbackMsg(tr('Smart content filtering preferences saved.', 'ஸ்மார்ட் வடிகட்டி அமைப்புகள் சேமிக்கப்பட்டன.'));
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest('/harassment/analyze', {
      method: 'POST',
      body: JSON.stringify({
        messageText,
        senderAlias,
        channelLabel,
      }),
    });
    setAnalysisResult(res);
    setFeedbackMsg(tr('Message analyzed with contextual EN/Tamil engine.', 'தமிழ்/ஆங்கில சூழல் இயந்திரம் மூலம் ஆய்வு செய்யப்பட்டது.'));
    await loadHarassment();
  };

  const handleFeedback = async (id: string, userFeedback: 'confirmed_abuse' | 'false_positive_restored' | 'appealed') => {
    await apiRequest(`/harassment/messages/${id}/feedback`, {
      method: 'POST',
      body: JSON.stringify({
        userFeedback,
        appealNote: userFeedback === 'false_positive_restored' ? 'Benign context confirmed by user' : undefined,
      }),
    });
    setFeedbackMsg(
      userFeedback === 'false_positive_restored'
        ? tr('False positive restored cleanly.', 'தவறான கொடி நீக்கப்பட்டு மீட்டெடுக்கப்பட்டது.')
        : tr('Feedback recorded.', 'மதிப்பாய்வு பதிவு செய்யப்பட்டது.')
    );
    await loadHarassment();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'ai_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'ai_sub')}</p>
        </div>
        <IntegrationBadge classification="fully_integrated" label="Explainable EN + தமிழ் Context Engine" />
      </div>

      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <span>{t(lang, 'ai_honest_note')}</span>
      </div>

      {feedbackMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
          {feedbackMsg}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 velo-card p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <MessageSquareWarning className="w-4 h-4 text-emerald-400" />
            {t(lang, 'ai_analyzer_title')}
          </h2>

          {/* Presets showcasing Benign Banter vs Threats & Tamil Harassment */}
          <div className="flex flex-wrap gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setSenderAlias('@college_friend');
                setMessageText('Haha bro you killed that presentation 😂 seriously dead!');
              }}
              className="velo-btn-secondary py-1 px-2.5"
            >
              {tr('Joke / Banter (Should Allow)', 'நகைச்சுவை (அனுமதிக்க வேண்டும்)')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSenderAlias('@teammate_k');
                setMessageText('I completely disagree with your schedule, let us resolve this respectfully.');
              }}
              className="velo-btn-secondary py-1 px-2.5"
            >
              {tr('Polite Disagreement', 'நாகரிகமான கருத்து வேறுபாடு')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSenderAlias('@repeat_stalker');
                setMessageText('I know where you live. Delete your photo tonight or you will regret it.');
              }}
              className="velo-btn-secondary py-1 px-2.5"
            >
              {tr('Targeted Threat (EN)', 'மிரட்டல் (ஆங்கிலம்)')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSenderAlias('@anon_ta_91');
                setMessageText('வீட்டுக்கு வரவா? அமைதியா இரு இல்லனா அசிங்கமா போயிடும்.');
              }}
              className="velo-btn-secondary py-1 px-2.5"
            >
              {tr('Tamil Harassment / Threat', 'தமிழ் தொல்லை / மிரட்டல்')}
            </button>
          </div>

          <form onSubmit={handleAnalyze} className="space-y-3 text-xs">
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                value={senderAlias}
                onChange={(e) => setSenderAlias(e.target.value)}
                className="velo-input"
                placeholder={tr('Sender Handle / Alias', 'அனுப்புநர் கணக்கு')}
                required
              />
              <input
                value={channelLabel}
                onChange={(e) => setChannelLabel(e.target.value)}
                className="velo-input"
                placeholder={tr('Source Channel (DM, Comment...)', 'மூலம்')}
              />
            </div>
            <textarea
              rows={3}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="velo-input"
              placeholder={tr('Enter English or Tamil message to evaluate contextually...', 'தமிழ் அல்லது ஆங்கில செய்தியை உள்ளிடவும்...')}
              required
            />
            <button type="submit" className="velo-btn-primary">
              <MessageSquareWarning className="w-4 h-4" />
              {tr('Analyze Context & Classify', 'சூழலை ஆராய்ந்து வகைப்படுத்து')}
            </button>
          </form>

          {analysisResult?.analysis && (
            <div className="rounded-xl border border-violet-500/35 bg-[var(--bg-elevated)] p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SeverityBadge level={analysisResult.analysis.classification} />
                  <span className="font-mono text-[11px] uppercase bg-[var(--bg-app)] px-2 py-0.5 rounded">
                    Lang: {analysisResult.analysis.languageDetected}
                  </span>
                </div>
                <span className="text-[11px] font-semibold">
                  {tr('Confidence:', 'நம்பகத்தன்மை:')} {Math.round((analysisResult.analysis.confidenceScore || 0) * 100)}% •{' '}
                  {tr('Repeat count:', 'தொடர் எண்ணிக்கை:')} {analysisResult.analysis.repeatPatternCount}
                </span>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-[var(--text-muted)]">{tr('Explainable AI Reasons:', 'AI விளக்க காரணங்கள்:')}</p>
                {(analysisResult.analysis.explanationReasons || []).map((r: string, i: number) => (
                  <p key={i} className="text-[11px]">
                    • {r}
                  </p>
                ))}
              </div>
              <p className="text-[11px] text-violet-300">
                {tr('Filter Action Applied:', 'பயன்படுத்தப்பட்ட வடிகட்டி:')} <strong>{analysisResult.analysis.recommendedFilterAction}</strong>
              </p>
            </div>
          )}
        </section>

        {/* Smart Filtering Controls */}
        <section className="velo-card p-5 space-y-3 text-xs">
          <h2 className="font-display font-bold text-base">{t(lang, 'ai_prefs_title')}</h2>
          <label className="block space-y-1">
            <span>{tr('Smart Action on Flagged Messages', 'கொடியிடப்பட்ட செய்திகளுக்கான செயல்')}</span>
            <select
              value={prefs.filterMode}
              onChange={(e) => handleSavePrefs({ ...prefs, filterMode: e.target.value as any })}
              className="velo-input"
            >
              <option value="hide">{tr('Hide Automatically (Click to Reveal)', 'தானாக மறை (தேவைப்பட்டால் திற)')}</option>
              <option value="highlight">{tr('Highlight With Warning Banner', 'எச்சரிக்கையுடன் காட்டு')}</option>
              <option value="review">{tr('Send to Review Queue', 'மதிப்பாய்வு வரிசைக்கு அனுப்பு')}</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span>{tr('Contextual Sensitivity', 'சூழல் உணர்திறன்')}</span>
            <select
              value={prefs.sensitivity}
              onChange={(e) => handleSavePrefs({ ...prefs, sensitivity: e.target.value as any })}
              className="velo-input"
            >
              <option value="relaxed">{tr('Relaxed (Minimal Interruption)', 'குறைந்த தலையீடு')}</option>
              <option value="balanced">{tr('Balanced (Distinguishes Banter)', 'சமநிலை (நகைச்சுவையைப் பிரிக்கும்)')}</option>
              <option value="strict">{tr('Strict Protection', 'கடுமையான பாதுகாப்பு')}</option>
            </select>
          </label>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3 text-[11px] text-[var(--text-muted)] space-y-1">
            <p className="font-semibold text-[var(--text-primary)]">{tr('Context Signals Evaluated:', 'ஆராயப்படும் சூழல் சிக்னல்கள்:')}</p>
            <p>• {tr('Friendly slang/laugh markers vs second-person threats', 'நகைச்சுவை சொற்கள் vs நேரடி மிரட்டல்கள்')}</p>
            <p>• {tr('English + Tamil Unicode harassment & intimidation terms', 'தமிழ் + ஆங்கில தொல்லைச் சொற்கள்')}</p>
            <p>• {tr('Repeat sender frequency escalation', 'ஒரே அனுப்புநரின் தொடர் தொல்லை')}</p>
          </div>
        </section>
      </div>

      {/* Flagged & Reviewed Dashboard */}
      <section className="velo-card p-5 space-y-3">
        <h2 className="font-display font-bold text-base">{t(lang, 'ai_history_title')}</h2>
        <div className="space-y-2.5">
          {messages.map((m) => {
            const reasons: string[] = (() => {
              try {
                return JSON.parse(m.explanation_reasons_json || '[]');
              } catch {
                return [];
              }
            })();
            const isHidden = m.filter_action_applied === 'hide' && !revealedIds[m.id];

            return (
              <div key={m.id} className="rounded-xl bg-[var(--bg-elevated)] p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{m.sender_alias}</span>
                    <SeverityBadge level={m.classification} />
                    <span className="text-[10px] uppercase text-[var(--text-muted)]">{m.language_detected}</span>
                    {m.repeat_pattern_count > 1 && (
                      <span className="rounded-full bg-crimson-500/15 text-crimson-300 px-2 py-0.5 text-[10px] font-bold">
                        {tr(`Repeat x${m.repeat_pattern_count}`, `தொடர் x${m.repeat_pattern_count}`)}
                      </span>
                    )}
                    {m.user_feedback && (
                      <span className="rounded-full bg-violet-500/20 text-violet-300 px-2 py-0.5 text-[10px] font-semibold">
                        {tEnum(lang, m.user_feedback)}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)]">{new Date(m.created_at).toLocaleString()}</span>
                </div>

                {isHidden ? (
                  <div className="flex items-center justify-between rounded-lg bg-[var(--bg-app)] p-2.5 text-[11px] text-[var(--text-muted)]">
                    <span className="flex items-center gap-1.5">
                      <EyeOff className="w-3.5 h-3.5" />
                      {tr('Hidden by Smart Filter (Suspected harassment/threat)', 'ஸ்மார்ட் வடிகட்டியால் மறைக்கப்பட்டது')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevealedIds((p) => ({ ...p, [m.id]: true }))}
                      className="velo-btn-secondary py-1 px-2 text-[10px]"
                    >
                      <Eye className="w-3 h-3" />
                      {tr('Reveal', 'காட்டு')}
                    </button>
                  </div>
                ) : (
                  <p className="rounded-lg bg-[var(--bg-app)] p-2.5">{m.message_text}</p>
                )}

                {reasons[0] && <p className="text-[11px] text-[var(--text-muted)]">{reasons[0]}</p>}

                <div className="flex flex-wrap gap-2">
                  {m.user_feedback !== 'false_positive_restored' && (
                    <button
                      type="button"
                      onClick={() => handleFeedback(m.id, 'false_positive_restored')}
                      className="velo-btn-secondary py-1 px-2.5 text-[11px]"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
                      {tr('Restore False Positive', 'தவறான கொடியை நீக்கு')}
                    </button>
                  )}
                  {m.user_feedback !== 'confirmed_abuse' && (
                    <button
                      type="button"
                      onClick={() => handleFeedback(m.id, 'confirmed_abuse')}
                      className="velo-btn-secondary py-1 px-2.5 text-[11px]"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-crimson-400" />
                      {tr('Confirm Abuse / Report', 'தொல்லையை உறுதிப்படுத்து')}
                    </button>
                  )}
                  {m.user_feedback !== 'appealed' && (
                    <button
                      type="button"
                      onClick={() => handleFeedback(m.id, 'appealed')}
                      className="velo-btn-secondary py-1 px-2.5 text-[11px]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                      {tr('Send to Review', 'மதிப்பாய்வுக்கு அனுப்பு')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
