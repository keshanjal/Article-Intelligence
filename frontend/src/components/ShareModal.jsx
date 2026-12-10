import { useEffect, useRef, useState } from 'react';
import {
  X,
  Share2,
  Link2,
  Copy,
  Check,
  Image as ImageIcon,
  Send,
  Plus,
  Trash2,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { LENS_LABEL_MAP } from './LensDashboard';
import SummaryCardTemplate from './SummaryCardTemplate';
import { formatAnalysisCardText } from '../utils/shareCard';

export default function ShareModal({
  isOpen,
  onClose,
  apiBase,
  authToken,
  historyId,
  summaryData,
  sourceLabel,
  sourceType,
  language,
  length,
  readingLevel,
  lens,
  sourceMeta,
  onToast,
}) {
  const [shareUrl, setShareUrl] = useState('');
  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [copiedType, setCopiedType] = useState('');
  const [isExportingPng, setIsExportingPng] = useState(false);

  // Saved webhooks & one-click push
  const [integrations, setIntegrations] = useState([]);
  const [newProvider, setNewProvider] = useState('slack');
  const [newLabel, setNewLabel] = useState('');
  const [newWebhookUrl, setNewWebhookUrl] = useState('');
  const [isSavingHook, setIsSavingHook] = useState(false);
  const [pushingId, setPushingId] = useState(null);

  const cardRef = useRef(null);

  const resolvedTitle = sourceLabel || `${language} Analysis`;
  const resolvedLensLabel = LENS_LABEL_MAP[summaryData?.lens || lens] || 'Quick Brief';

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    setShareUrl('');

    if (authToken) {
      fetch(`${apiBase}/api/integrations`, {
        headers: { Authorization: `Bearer ${authToken}` },
      })
        .then((r) => (r.ok ? r.json() : []))
        .then((data) => setIntegrations(data))
        .catch(() => {});
    }
  }, [isOpen, authToken, apiBase]);

  if (!isOpen || !summaryData) return null;

  const ensureShareUrl = async () => {
    if (shareUrl) return shareUrl;
    setIsCreatingLink(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      };
      const resp = await fetch(`${apiBase}/api/share/create`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          history_id: historyId || null,
          summary_data: summaryData,
          source_label: resolvedTitle,
          source_type: sourceType || 'text',
          target_language: language,
          length_format: length,
          reading_level: readingLevel,
          lens,
          source_meta: sourceMeta || null,
        }),
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        const detail = Array.isArray(errData.detail)
          ? errData.detail.map((d) => d.msg).join(', ')
          : errData.detail;
        throw new Error(detail || 'Could not create share link');
      }
      const data = await resp.json();
      const fullUrl = `${apiBase}/s/${data.slug}`;
      setShareUrl(fullUrl);
      return fullUrl;
    } finally {
      setIsCreatingLink(false);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      const url = await ensureShareUrl();
      await navigator.clipboard.writeText(url);
      setCopiedType('link');
      onToast?.('Public share link copied!');
      setTimeout(() => setCopiedType(''), 2000);
    } catch (err) {
      onToast?.(err.message || 'Failed to create share link', 'error');
    }
  };

  const handleCopySlack = async () => {
    try {
      const url = await ensureShareUrl().catch(() => shareUrl || '');
      const text = formatAnalysisCardText({
        title: resolvedTitle,
        summaryData,
        language,
        length,
        readingLevel,
        lensLabel: resolvedLensLabel,
        shareUrl: url,
      });
      await navigator.clipboard.writeText(text);
      setCopiedType('slack');
      onToast?.('Formatted Slack brief copied!');
      setTimeout(() => setCopiedType(''), 2000);
    } catch {
      onToast?.('Copy failed', 'error');
    }
  };

  const handleNativeOrSocialShare = async (platform) => {
    try {
      const url = await ensureShareUrl();
      const cardText = formatAnalysisCardText({
        title: resolvedTitle,
        summaryData,
        language,
        length,
        readingLevel,
        lensLabel: resolvedLensLabel,
        shareUrl: url,
      });

      if (platform === 'native' && navigator.share) {
        await navigator.share({ title: resolvedTitle, text: cardText, url });
      } else if (platform === 'whatsapp') {
        window.open(`https://wa.me/?text=${encodeURIComponent(cardText)}`, '_blank', 'noopener');
      } else if (platform === 'linkedin') {
        window.open(
          `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
          '_blank',
          'noopener'
        );
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setIsExportingPng(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
      });
      const safeName = resolvedTitle.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 45);
      const a = document.createElement('a');
      a.download = `${safeName}_Card.png`;
      a.href = dataUrl;
      a.click();
      onToast?.('PNG Analysis Card downloaded!');
    } catch {
      onToast?.('Could not generate PNG card', 'error');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleSaveIntegration = async (e) => {
    e.preventDefault();
    if (!newLabel.trim() || !newWebhookUrl.trim()) return;
    setIsSavingHook(true);
    try {
      const resp = await fetch(`${apiBase}/api/integrations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          provider: newProvider,
          label: newLabel.trim(),
          webhook_url: newWebhookUrl.trim(),
        }),
      });
      if (!resp.ok) throw new Error('Failed to save webhook');
      const created = await resp.json();
      setIntegrations((prev) => [{ ...created, webhook_url_masked: 'Configured' }, ...prev]);
      setNewLabel('');
      setNewWebhookUrl('');
      onToast?.(`${created.label} saved!`);
    } catch (err) {
      onToast?.(err.message || 'Could not save integration', 'error');
    } finally {
      setIsSavingHook(false);
    }
  };

  const handleDeleteIntegration = async (id) => {
    try {
      await fetch(`${apiBase}/api/integrations/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      setIntegrations((prev) => prev.filter((item) => item.id !== id));
      onToast?.('Webhook removed');
    } catch {
      onToast?.('Delete failed', 'error');
    }
  };

  const handlePushIntegration = async (integration) => {
    setPushingId(integration.id);
    try {
      const url = await ensureShareUrl().catch(() => null);
      const resp = await fetch(`${apiBase}/api/share/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          integration_id: integration.id,
          title: resolvedTitle,
          summary_data: summaryData,
          share_url: url,
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.detail || 'Webhook push failed');
      }
      onToast?.(`Sent to ${integration.label}!`);
    } catch (err) {
      onToast?.(err.message || 'Webhook delivery failed', 'error');
    } finally {
      setPushingId(null);
    }
  };

  return (
    <>
      {/* Off-screen designed summary card rendered for crisp 2x PNG export */}
      <div className="fixed -left-[9999px] top-0 pointer-events-none" aria-hidden="true">
        <SummaryCardTemplate
          ref={cardRef}
          title={resolvedTitle}
          summaryData={summaryData}
          language={language}
          length={length}
          readingLevel={readingLevel}
          lensLabel={resolvedLensLabel}
        />
      </div>

      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto space-y-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Share2 className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-800">Share & Broadcast</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
              aria-label="Close share modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 1. Public Share Link with OG Rich Preview */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Public Link (With Rich Social / Slack Preview)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl || 'Click "Generate & Copy" to create a public URL'}
                className="flex-1 text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-600"
              />
              <button
                type="button"
                onClick={handleCopyShareLink}
                disabled={isCreatingLink}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0 disabled:opacity-50"
              >
                {isCreatingLink ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : copiedType === 'link' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
                <span>
                  {isCreatingLink
                    ? 'Generating...'
                    : copiedType === 'link'
                    ? 'Copied'
                    : shareUrl
                    ? 'Copy Link'
                    : 'Generate & Copy'}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopySlack}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
              >
                {copiedType === 'slack' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                Copy Brief Card
              </button>

              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={isExportingPng}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-50"
              >
                {isExportingPng ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                PNG Analysis Card
              </button>

              <button
                type="button"
                onClick={() => handleNativeOrSocialShare('whatsapp')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-700"
              >
                WhatsApp <ExternalLink className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() => handleNativeOrSocialShare('linkedin')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-xs font-semibold text-blue-700"
              >
                LinkedIn <ExternalLink className="w-3 h-3" />
              </button>

              {typeof navigator !== 'undefined' && navigator.share && (
                <button
                  type="button"
                  onClick={() => handleNativeOrSocialShare('native')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                >
                  OS Share
                </button>
              )}
            </div>
          </div>

          {/* 2. Server-Side Webhook Push (Slack, Discord, MS Teams, Zapier/n8n) */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              One-Click Team Channels (Slack / Discord / Teams / Zapier)
            </h3>

            {!authToken ? (
              <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
                Sign in to save Slack, Discord, MS Teams, or Zapier/n8n webhook URLs for one-click broadcasting.
              </p>
            ) : (
              <>
                {integrations.length > 0 && (
                  <div className="space-y-2">
                    {integrations.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">
                            {item.label}{' '}
                            <span className="uppercase text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 ml-1">
                              {item.provider}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-400">{item.webhook_url_masked}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={pushingId === item.id}
                            onClick={() => handlePushIntegration(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            {pushingId === item.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            Send
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteIntegration(item.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                            title="Delete webhook"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSaveIntegration} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={newProvider}
                    onChange={(e) => setNewProvider(e.target.value)}
                    className="sm:col-span-3 text-xs p-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="slack">Slack</option>
                    <option value="discord">Discord</option>
                    <option value="teams">MS Teams</option>
                    <option value="webhook">Zapier / n8n</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Channel label (e.g. #research)"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    className="sm:col-span-4 text-xs p-2.5 rounded-xl border border-slate-300"
                  />
                  <input
                    type="url"
                    required
                    placeholder="https://hooks.slack.com/..."
                    value={newWebhookUrl}
                    onChange={(e) => setNewWebhookUrl(e.target.value)}
                    className="sm:col-span-5 text-xs p-2.5 rounded-xl border border-slate-300"
                  />
                  <button
                    type="submit"
                    disabled={isSavingHook}
                    className="sm:col-span-12 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Save Webhook Destination
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}