import { Copy, EyeOff, Flag, Image, ScanSearch, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IntegrationBadge, SeverityBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest } from '../lib/api';

export function AntiDoxxPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);

  const [prefs, setPrefs] = useState({
    detectPhones: true,
    detectEmails: true,
    detectIds: true,
    detectAddresses: true,
    detectHandlesWorkplace: true,
  });
  const [content, setContent] = useState(
    'Meet me near 42 Gandhi Street, Adyar, Chennai. Call +91 98401 23456 or email ananya.dev@gmail.com (Aadhaar 4512 8899 1204).'
  );
  const [sourceLabel, setSourceLabel] = useState('Pre-Post Privacy Check');
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageName, setImageName] = useState('');
  const [result, setResult] = useState<any>(null);
  const [scans, setScans] = useState<any[]>([]);
  const [feedback, setFeedback] = useState('');

  const loadAntiDoxx = async () => {
    try {
      const [pRes, sRes] = await Promise.all([
        apiRequest<{ preferences: typeof prefs }>('/doxx/preferences'),
        apiRequest<{ scans: any[] }>('/doxx/scans'),
      ]);
      if (pRes.preferences) setPrefs(pRes.preferences);
      setScans(sRes.scans || []);
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadAntiDoxx();
  }, []);

  const handleSavePrefs = async (next: typeof prefs) => {
    setPrefs(next);
    await apiRequest('/doxx/preferences', {
      method: 'PUT',
      body: JSON.stringify(next),
    });
    setFeedback(tr('Sensitive category rules updated.', 'உணர்திறன் வகை அமைப்புகள் சேமிக்கப்பட்டன.'));
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageBase64(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest('/doxx/scan', {
      method: 'POST',
      body: JSON.stringify({
        content,
        sourceLabel,
        imageBase64,
        saveToHistory: true,
      }),
    });
    setResult(res);
    setFeedback(tr('Content scanned and redacted preview prepared.', 'உள்ளடக்கம் ஆய்வு செய்யப்பட்டு மறைக்கப்பட்ட முன்மாதிரி தயாரானது.'));
    await loadAntiDoxx();
  };

  const handleReportScan = async (id: string) => {
    await apiRequest(`/doxx/scans/${id}/report`, { method: 'POST', body: '{}' });
    await loadAntiDoxx();
  };

  const handleDeleteScan = async (id: string) => {
    await apiRequest(`/doxx/scans/${id}`, { method: 'DELETE' });
    await loadAntiDoxx();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'doxx_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'doxx_sub')}</p>
        </div>
        <IntegrationBadge classification="fully_integrated" label="PII + Compound Risk + EXIF Scrubber" />
      </div>

      <div className="rounded-xl border border-violet-500/35 bg-violet-500/10 p-3.5 text-xs text-violet-200 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
        <span>{t(lang, 'doxx_honest_note')}</span>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 velo-card p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <ScanSearch className="w-4 h-4 text-violet-400" />
            {t(lang, 'doxx_scanner_title')}
          </h2>

          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() =>
                setContent(
                  'Home tonight at 18 Bharathi Nagar, Guindy. Urgent ping +91 98401 55500, email priya@gmail.com, Aadhaar 6122 3344 7788'
                )
              }
              className="velo-btn-secondary py-1 px-2.5 text-[11px]"
            >
              {tr('Compound High-Risk Sample', 'கூட்டு அபாய மாதிரி')}
            </button>
            <button
              type="button"
              onClick={() => setContent('Heading to the tech meetup downtown! Looking forward to the AI panel.')}
              className="velo-btn-secondary py-1 px-2.5 text-[11px]"
            >
              {tr('Safe Public Post Sample', 'பாதுகாப்பான பதிவு மாதிரி')}
            </button>
          </div>

          <form onSubmit={handleScan} className="space-y-3">
            <input
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              className="velo-input text-xs"
              placeholder={tr('Content Source Label', 'ஆதாரப் பெயர்')}
            />
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="velo-input text-xs"
              placeholder={tr('Paste draft post, bio, or message before publishing...', 'வெளியிடும் முன் உரையை உள்ளிடவும்...')}
              required
            />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-elevated)] p-3 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <Image className="w-4 h-4 text-violet-400" />
                <span>{imageName ? `${tr('Attached:', 'இணைக்கப்பட்டது:')} ${imageName}` : tr('Optional: Scrub EXIF/GPS from JPEG/PNG Photo', 'விருப்பம்: JPEG/PNG EXIF நீக்கம்')}</span>
                <input type="file" accept="image/jpeg,image/png" onChange={handleImagePick} className="hidden" />
              </label>
              {imageBase64 && (
                <button type="button" onClick={() => { setImageBase64(undefined); setImageName(''); }} className="text-crimson-400 text-[11px]">
                  {tr('Remove photo', 'நீக்கு')}
                </button>
              )}
            </div>
            <button type="submit" className="velo-btn-primary text-xs">
              <EyeOff className="w-4 h-4" />
              {tr('Run Exposure Scan & Redact', 'ஆய்வு செய்து மறைப்பு தயாராக்கு')}
            </button>
          </form>

          {result?.analysis && (
            <div className="rounded-xl border border-violet-500/35 bg-[var(--bg-elevated)] p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[var(--text-muted)] mr-2">{tr('Doxxing Risk Score:', 'அபாய மதிப்பெண்:')}</span>
                  <strong className="text-base">{result.analysis.riskScore} / 100</strong>
                </div>
                <SeverityBadge level={result.analysis.riskLevel} />
              </div>

              {result.exifStripped && (
                <p className="text-emerald-300 font-semibold">
                  {tr('EXIF/APP metadata markers stripped cleanly from attached image.', 'படத்தின் EXIF/GPS மெட்டாடேட்டா பாதுகாப்பாக நீக்கப்பட்டது.')}
                </p>
              )}

              {(result.analysis.patternFlags || []).length > 0 && (
                <div className="rounded-lg bg-crimson-600/15 border border-crimson-500/30 p-2.5 text-crimson-200">
                  <strong>{tr('Exposure Pattern Detected:', 'கூட்டு வெளிப்பாடு கண்டறியப்பட்டது:')}</strong>{' '}
                  {result.analysis.patternFlags.join(' • ')}
                </div>
              )}

              <div className="space-y-1">
                <p className="font-semibold text-[var(--text-muted)]">{tr('Why Flagged:', 'கொடியிடப்பட்ட காரணம்:')}</p>
                {(result.analysis.findingsExplanation || []).map((ex: any, i: number) => (
                  <p key={i} className="text-[11px]">
                    • <strong>[{ex.category}]</strong> {ex.reason} (<span className="font-mono">{ex.maskedSample}</span>)
                  </p>
                ))}
              </div>

              <div className="rounded-lg bg-[var(--bg-app)] p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-300">{tr('Suggested Redacted Output:', 'பரிந்துரைக்கப்பட்ட மறைக்கப்பட்ட உரை:')}</span>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(result.analysis.redactedPreview)}
                    className="velo-btn-secondary py-1 px-2 text-[10px]"
                  >
                    <Copy className="w-3 h-3" />
                    {tr('Copy Redacted', 'நகலெடு')}
                  </button>
                </div>
                <p className="font-mono text-[11px]">{result.analysis.redactedPreview}</p>
              </div>
            </div>
          )}
        </section>

        {/* User-Controlled Sensitive Categories */}
        <section className="velo-card p-5 space-y-3 text-xs">
          <h2 className="font-display font-bold text-base">{t(lang, 'doxx_toggles_title')}</h2>
          <p className="text-[var(--text-muted)]">
            {tr('Toggle which personal identifier categories VELO checks when scanning your content.', 'சோதனையின் போது எந்த வகைகளைக் கண்டறிய வேண்டும் எனத் தேர்ந்தெடுக்கவும்.')}
          </p>
          {[
            { key: 'detectPhones', en: 'Phone Numbers (+91 / Mobile)', ta: 'தொலைபேசி எண்கள்' },
            { key: 'detectEmails', en: 'Email Addresses', ta: 'மின்னஞ்சல் முகவரிகள்' },
            { key: 'detectIds', en: 'Aadhaar / PAN Government IDs', ta: 'ஆதார் / பான் எண்கள்' },
            { key: 'detectAddresses', en: 'Home Streets, Landmarks & PINs', ta: 'வீட்டு முகவரி & PIN குறியீடு' },
            { key: 'detectHandlesWorkplace', en: '@Handles & Workplace/College Clues', ta: 'சமூக கணக்கு & பணி/கல்லூரி தடயங்கள்' },
          ].map((item) => (
            <label key={item.key} className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] p-3 cursor-pointer">
              <span>{tr(item.en, item.ta)}</span>
              <input
                type="checkbox"
                checked={(prefs as any)[item.key]}
                onChange={(e) => handleSavePrefs({ ...prefs, [item.key]: e.target.checked })}
              />
            </label>
          ))}
        </section>
      </div>

      {/* Private Scan History */}
      <section className="velo-card p-5 space-y-3">
        <h2 className="font-display font-bold text-base">{t(lang, 'doxx_history_title')}</h2>
        <div className="space-y-2">
          {scans.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-elevated)] p-3 text-xs">
              <div className="space-y-0.5 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{s.source_label}</span>
                  <SeverityBadge level={s.risk_level} />
                  <span className="text-[11px] font-bold">{s.risk_score}/100</span>
                  {s.review_status === 'reported' && (
                    <span className="rounded-full bg-amber-500/20 text-amber-300 px-2 py-0.5 text-[10px]">
                      {tr('Exposure Reported', 'புகார் பதிவு')}
                    </span>
                  )}
                </div>
                <p className="font-mono text-[11px] text-[var(--text-muted)]">{s.redacted_preview}</p>
              </div>
              <div className="flex items-center gap-2">
                {s.review_status !== 'reported' && (
                  <button type="button" onClick={() => handleReportScan(s.id)} className="velo-btn-secondary py-1 px-2.5 text-[11px]">
                    <Flag className="w-3.5 h-3.5" />
                    {tr('Report Exposure', 'புகார்')}
                  </button>
                )}
                <button type="button" onClick={() => handleDeleteScan(s.id)} className="p-1.5 text-crimson-400 hover:bg-crimson-500/10 rounded-lg" aria-label="Delete scan">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
