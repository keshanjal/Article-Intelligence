import {
  LayoutDashboard,
  FilePlus2,
  Library,
  FolderKanban,
  GitCompare,
  Wand2,
  Webhook,
  Globe,
  Settings,
  UserCircle2,
  LogOut,
  LogIn,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

const WORKSPACE_NAV = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'new-analysis', label: 'New Analysis', Icon: FilePlus2 },
  { id: 'library', label: 'Research Library', Icon: Library },
  { id: 'collections', label: 'Collections', Icon: FolderKanban },
];

const TOOLS_NAV = [
  { id: 'compare', label: 'Cross-Document Research', Icon: GitCompare },
  { id: 'repurpose', label: 'Repurpose Studio', Icon: Wand2 },
];

const INTEGRATIONS_NAV = [
  { id: 'integrations', label: 'Webhooks & Integrations', Icon: Webhook },
  { id: 'extension', label: 'Chrome Extension', Icon: Globe },
];

export default function SidebarNav({
  currentPage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  authToken,
  userEmail,
  onOpenAuth,
  onLogout,
  historyCount = 0,
}) {
  const renderGroup = (title, items) => (
    <div className="space-y-1">
      {!collapsed && (
        <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {title}
        </p>
      )}
      {items.map(({ id, label, Icon }) => {
        const active = currentPage === id;
        return (
          <button
            key={id}
            type="button"
            title={collapsed ? label : undefined}
            onClick={() => {
              onNavigate(id);
              onCloseMobile?.();
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
              active
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            } ${collapsed ? 'justify-center' : ''}`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate flex-1 text-left">{label}</span>}
            {!collapsed && id === 'library' && historyCount > 0 && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300'
                }`}
              >
                {historyCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const railBody = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0D1424] border-r border-slate-200 dark:border-slate-800 select-none">
      <div className="h-14 px-3 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              Article Intelligence
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              Understand more. Research smarter.
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ml-auto"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          title="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-2.5 space-y-5">
        {renderGroup('WORKSPACE', WORKSPACE_NAV)}
        {renderGroup('RESEARCH TOOLS', TOOLS_NAV)}
        {renderGroup('INTEGRATIONS', INTEGRATIONS_NAV)}
      </nav>

      <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1 shrink-0">
        <button
          type="button"
          title={collapsed ? 'Settings' : undefined}
          onClick={() => {
            onNavigate('settings');
            onCloseMobile?.();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
            currentPage === 'settings'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
          } ${collapsed ? 'justify-center' : ''}`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Settings</span>}
        </button>

        {authToken ? (
          <>
            {!collapsed && userEmail && (
              <div className="px-3 py-1.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                <UserCircle2 className="w-4 h-4 shrink-0 text-indigo-500" />
                <span className="truncate">{userEmail}</span>
              </div>
            )}
            <button
              type="button"
              title={collapsed ? 'Sign Out' : undefined}
              onClick={onLogout}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors ${
                collapsed ? 'justify-center' : ''
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Sign Out</span>}
            </button>
          </>
        ) : (
          <button
            type="button"
            title={collapsed ? 'Sign In' : undefined}
            onClick={onOpenAuth}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign In</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{railBody}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
          <div className="relative z-10 w-[248px] max-w-[82vw] h-full">{railBody}</div>
        </div>
      )}
    </>
  );
}