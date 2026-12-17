import { useCallback, useEffect, useRef, useState } from 'react';
import { Webhook, Globe, Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';

export default function IntegrationsView({
  apiBase,
  authToken,
  activeSection = 'webhooks',
  onSelectSection,
  onOpenAuth,
  onToast,
}) {
  const [savedWebhooks, setSavedWebhooks] = useState([]);
  const [provider, setProvider] = useState('slack');
  const [label, setLabel] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [extensionSimulatedEnabled, setExtensionSimulatedEnabled] = useState(true);
  const [loadError, setLoadError] = useState('');

  const webhooksRef = useRef(null);
  const extensionRef = useRef(null);

  useEffect(() => {
    if (activeSection === 'extension' && extensionRef.current) {
      extensionRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeSection]);

  const loadIntegrations = useCallback(async () => {
    setLoadError('');
    if (!authToken || !apiBase) {
      setSavedWebhooks([]);
      return;
    }
    try {
      const res = await fetch(`${apiBase}/api/integrations`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        setSavedWebhooks([]);
        return;
      }
      const data = await res.json();
      setSavedWebhooks(Array.isArray(data) ? data : []);
    } catch {
      setSavedWebhooks([]);
      setLoadError('Could not reach integrations service (showing local state).');
    }
  }, [apiBase, authToken]);

  useEffect(() => {
    loadIntegrations();
  }, [loadIntegrations]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth?.();
      return;
    }
    if (!label.trim() || !webhookUrl.trim()) return;
    try {
      const res = await fetch(`${apiBase}/api/integrations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          provider,
          label: label.trim(),
          webhook_url: webhookUrl.trim(),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.detail || 'Could not save webhook');
      }
      setLabel('');
      setWebhookUrl('');
      onToast?.('Webhook integration saved');
      await loadIntegrations();
    } catch (err) {
      onToast?.(err?.message || 'Failed to save integration', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!authToken || !id) return;
    try {
      const res = await fetch(`${apiBase}/api/integrations/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        setSavedWebhooks((prev) => (Array.isArray(prev) ? prev.filter((item) => item.id !== id) : []));
        onToast?.('Integration removed');
      }
    } catch {
      onToast?.('Could not remove integration', 'error');
    }
  };

  const safeList = Array.isArray(savedWebhooks) ? savedWebhooks : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            Webhooks &amp; Integrations
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage webhook destinations and inspect Chrome Extension companion status.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-1 self-start">
          <button
            type="button"
            onClick={() => onSelectSection?.('webhooks')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeSection !== 'extension'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Webhooks
          </button>
          <button
            type="button"
            onClick={() => onSelectSection?.('extension')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeSection === 'extension'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Chrome Extension
          </button>
        </div>
      </div>

      {loadError && (
        <div className="p-3.5 rounded-xl border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Chrome Extension Companion Card */}
      <div
        ref={extensionRef}
        className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
          activeSection === 'extension'
            ? 'border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20 ring-1 ring-indigo-500/40'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235]'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Manifest V3 Chrome Extension
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                Simulated Companion Status
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Extracts active browser tabs and YouTube captions when opened from the extension popup.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setExtensionSimulatedEnabled((prev) => !prev);
            onToast?.('Updated simulated Chrome Extension status');
          }}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border shrink-0 transition-colors ${
            extensionSimulatedEnabled
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-slate-100 dark:bg-[#202D42] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {extensionSimulatedEnabled ? 'Companion Ready (Simulated)' : 'Paused (Simulated)'}
          </span>
        </button>
      </div>

      {/* Add Webhook */}
      <form
        ref={webhooksRef}
        onSubmit={handleAdd}
        className={`rounded-2xl border p-5 space-y-3 transition-all ${
          activeSection !== 'extension'
            ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235]'
            : 'border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#182235]/80'
        }`}
      >
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Webhook className="w-4 h-4 text-indigo-500" />
          <span>Add Webhook Destination</span>
        </h2>
        {!authToken && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            Guest mode active — sign in to save webhook integrations to your account.
          </p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="slack">Slack</option>
            <option value="discord">Discord</option>
            <option value="teams">Microsoft Teams</option>
            <option value="generic">Generic / Zapier / n8n</option>
          </select>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (e.g., #research-digest)"
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-900 dark:text-slate-100"
          />
          <input
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://hooks.slack.com/services/..."
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={!label.trim() || !webhookUrl.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Save Webhook</span>
          </button>
        </div>
      </form>

      {/* Saved Webhooks */}
      {safeList.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-5 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Saved Webhooks
          </h3>
          {safeList.map((w, idx) => (
            <div
              key={w.id ?? idx}
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#202D42]/60 text-xs"
            >
              <div className="min-w-0">
                <span className="font-bold text-slate-900 dark:text-slate-100">{w.label}</span>
                <span className="ml-2 uppercase text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {w.provider}
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {w.webhook_url_masked || 'Configured'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(w.id)}
                className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg shrink-0"
                title="Remove webhook"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}