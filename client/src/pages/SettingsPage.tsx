import { useState, useEffect, useCallback, FormEvent } from 'react';
import { useAuth } from '@clerk/react';
import { apiFetch } from '../lib/api';
import type { Settings } from '../types/ticket';

export default function SettingsPage() {
  const { getToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [orgName, setOrgName] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [copied, setCopied] = useState(false);

  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = await getToken();
      const result = await apiFetch<Settings>('/api/settings', {
        token: token ?? undefined,
      });
      setOrgName(result.name ?? '');
      setOpenaiKey(result.settings?.openaiApiKey ?? '');
      setApiKey(result.apiKey ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      setSuccess(false);
      const token = await getToken();
      await apiFetch('/api/settings', {
        method: 'PATCH',
        token: token ?? undefined,
        body: JSON.stringify({
          name: orgName,
          settings: { openaiApiKey: openaiKey },
        }),
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyApiKey = async () => {
    try {
      await navigator.clipboard.writeText(apiKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for non-HTTPS
      const textarea = document.createElement('textarea');
      textarea.value = apiKey;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl space-y-6 animate-pulse">
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
          <div className="h-5 bg-gray-200 rounded w-32 mb-4" />
          <div className="h-10 bg-gray-200 rounded w-full mb-4" />
          <div className="h-5 bg-gray-200 rounded w-32 mb-4" />
          <div className="h-10 bg-gray-200 rounded w-full" />
        </div>
      </div>
    );
  }

  if (error && !orgName && !apiKey) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
        <p className="text-red-600 font-medium mb-2">Failed to load settings</p>
        <p className="text-gray-500 text-sm mb-4">{error}</p>
        <button onClick={fetchSettings} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <form onSubmit={handleSave} className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 space-y-5">
        <h3 className="text-base font-semibold text-gray-900">General Settings</h3>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-600 text-sm">{error}</div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-green-600 text-sm">
            Settings saved successfully.
          </div>
        )}

        <div>
          <label className="block text-sm text-gray-600 mb-1">Organization Name</label>
          <input
            type="text"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            placeholder="Your organization"
            className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-600 mb-1">OpenAI API Key</label>
          <input
            type="password"
            value={openaiKey}
            onChange={(e) => setOpenaiKey(e.target.value)}
            placeholder="sk-..."
            className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
          />
          <p className="text-xs text-gray-400 mt-1">Used for AI agent processing. Never shared or exposed.</p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      {/* API Key section */}
      {apiKey && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 space-y-3">
          <h3 className="text-base font-semibold text-gray-900">API Key</h3>
          <p className="text-xs text-gray-400">Use this key to integrate with the Fixo API from external applications.</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 font-mono truncate">
              {apiKey}
            </code>
            <button
              type="button"
              onClick={handleCopyApiKey}
              className="flex-shrink-0 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg px-3 py-2 text-sm transition-colors"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
