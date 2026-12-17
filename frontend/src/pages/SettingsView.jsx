import { Sun, Moon } from 'lucide-react';

const LANGUAGES = [
  'English', 'Hindi', 'Spanish', 'French', 'German', 'Japanese',
  'Korean', 'Chinese (Mandarin)', 'Arabic', 'Portuguese', 'Russian',
];

const LENGTHS = ['Short', 'Detailed', 'Key points'];
const LEVELS = ['Elementary', 'General Public', 'Academic'];

export default function SettingsView({
  authToken,
  userEmail,
  onOpenAuth,
  onLogout,
  theme,
  onToggleTheme,
  language,
  onLanguageChange,
  summaryLength,
  onLengthChange,
  readingLevel,
  onLevelChange,
  onToast,
}) {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Manage your account, appearance, and default analysis preferences.
        </p>
      </div>

      {/* Account */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Account</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {authToken ? `Signed in as ${userEmail}` : 'Guest mode — sign in to save history and compare documents.'}
          </p>
        </div>
        {authToken ? (
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            Sign Out
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            Sign In
          </button>
        )}
      </section>

      {/* Appearance */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Appearance</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Current theme: <strong className="capitalize">{theme}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs font-semibold text-slate-800 dark:text-slate-100"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
          <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'}</span>
        </button>
      </section>

      {/* Default Preferences */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182235] p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Default Analysis Preferences
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5 text-slate-600 dark:text-slate-300">
              Default Language
            </label>
            <select
              value={language}
              onChange={(e) => {
                onLanguageChange(e);
                onToast?.(`Default language set to ${e.target.value}`);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-900 dark:text-slate-100"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5 text-slate-600 dark:text-slate-300">
              Default Length
            </label>
            <select
              value={summaryLength}
              onChange={(e) => {
                onLengthChange(e.target.value);
                onToast?.(`Default length set to ${e.target.value}`);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-900 dark:text-slate-100"
            >
              {LENGTHS.map((len) => (
                <option key={len} value={len}>
                  {len}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5 text-slate-600 dark:text-slate-300">
              Default Reading Level
            </label>
            <select
              value={readingLevel}
              onChange={(e) => {
                onLevelChange(e.target.value);
                onToast?.(`Default reading level set to ${e.target.value}`);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#202D42] text-xs text-slate-900 dark:text-slate-100"
            >
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}