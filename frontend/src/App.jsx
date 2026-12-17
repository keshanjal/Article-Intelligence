import { useState, useRef, useEffect, useCallback } from 'react';
import {
  FileText, Link as LinkIcon, Upload, Globe, ArrowRight, ArrowLeft, Plus, Loader2,
  Brain, X, Monitor, Video, Mic, Sun, Moon, Menu
} from 'lucide-react';
import SidebarNav from './components/SidebarNav';
import AuthModal from './components/AuthModal';
import HistorySidebar from './components/HistorySidebar';
import SourceDrawer from './components/SourceDrawer';
import { LENS_OPTIONS } from './components/LensDashboard';
import ShareModal from './components/ShareModal';
import CompareModal from './components/CompareModal';
import AnalysisWorkspace from './components/workspace/AnalysisWorkspace';

import DashboardView from './pages/DashboardView';
import ResearchLibraryView from './pages/ResearchLibraryView';
import CollectionsView from './pages/CollectionsView';
import CrossDocumentView from './pages/CrossDocumentView';
import RepurposeStudioView from './pages/RepurposeStudioView';
import IntegrationsView from './pages/IntegrationsView';
import SettingsView from './pages/SettingsView';

import { SAMPLE_ANALYSES } from './data/sampleAnalyses';

const API_BASE = import.meta.env.DEV
  ? 'http://127.0.0.1:8000'
  : 'https://article-intelligence-api.onrender.com';

const ACTIVE_HISTORY_STORAGE_KEY = 'ai_active_history_id';
const VISITOR_ID_STORAGE_KEY = 'ai_visitor_id';
const SESSION_VISIT_TRACKED_KEY = 'ai_visit_tracked';

const PAGE_TITLES = {
  dashboard: 'Dashboard',
  'new-analysis': 'New Analysis',
  library: 'Research Library',
  workspace: 'Analysis Workspace',
  collections: 'Collections',
  compare: 'Cross-Document Research',
  repurpose: 'Repurpose Studio',
  integrations: 'Webhooks & Integrations',
  extension: 'Chrome Extension',
  settings: 'Settings',
};

function getVisitorId() {
  try {
    let id = localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(VISITOR_ID_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return 'guest-browser';
  }
}

function extractLeadingHeading(markdownText) {
  if (!markdownText) return '';
  const match = String(markdownText).match(/^\s*#{1,3}\s+([^\n]+)\n+/);
  return match ? match[1].trim() : '';
}

function normalizeSummaryMarkdown(markdownText) {
  if (!markdownText) return '';
  return String(markdownText)
    .replace(/^\s*#{1,3}\s+[^\n]+\n+/, '')
    .trim();
}

function linkifyCitations(markdownText) {
  if (!markdownText) return '';
  return String(markdownText).replace(/\[((?:P?\d+)(?:\s*,\s*P?\d+)*)\]/g, (match, group) => {
    const ids = group
      .split(',')
      .map((part) => part.trim().replace(/^P/i, ''))
      .filter((num) => /^\d+$/.test(num));
    if (ids.length === 0) return match;
    return ids.map((id) => `[P${id}](#cite-${id})`).join(' ');
  });
}

function fallbackParagraphs(fullText) {
  if (!fullText) return [];
  return fullText
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((text, i) => ({ id: i + 1, label: `P${i + 1}`, text }));
}

function isYouTubeUrlString(str) {
  return /(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/|embed\/)|youtu\.be\/)/i.test(str || '');
}

export default function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [inputMode, setInputMode] = useState('text');

  // Auth & History state
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('ai_auth_token') || '');
  const [userEmail, setUserEmail] = useState(() => localStorage.getItem('ai_auth_email') || '');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);

  // Preferences
  const [language, setLanguage] = useState(() => localStorage.getItem('ai_pref_lang') || 'English');
  const [summaryLength, setSummaryLength] = useState(() => localStorage.getItem('ai_pref_len') || 'Short');
  const [readingLevel, setReadingLevel] = useState(() => localStorage.getItem('ai_pref_level') || 'General Public');
  const [lens, setLens] = useState(() => localStorage.getItem('ai_pref_lens') || 'quick_brief');

  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('ai_pref_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('ai_pref_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Session analytics
  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_VISIT_TRACKED_KEY)) return;
      sessionStorage.setItem(SESSION_VISIT_TRACKED_KEY, '1');
    } catch {
      // ignore storage errors
    }

    const visitorId = getVisitorId();
    const headers = {
      'Content-Type': 'application/json',
      'X-Visitor-Id': visitorId,
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    fetch(`${API_BASE}/api/analytics/event`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        event_type: 'page_visit',
        visitor_id: visitorId,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [authToken]);

  // Inputs
  const [textInput, setTextInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [youtubeInput, setYoutubeInput] = useState('');
  const [podcastInput, setPodcastInput] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);

  // Per-mode states
  const [summaries, setSummaries] = useState({ text: null, url: null, file: null, youtube: null, podcast: null, tab: null });
  const [fullTexts, setFullTexts] = useState({ text: '', url: '', file: '', youtube: '', podcast: '', tab: '' });
  const [chatHistories, setChatHistories] = useState({ text: [], url: [], file: [], youtube: [], podcast: [], tab: [] });
  const [chatInputs, setChatInputs] = useState({ text: '', url: '', file: '', youtube: '', podcast: '', tab: '' });
  const [activeHistoryIds, setActiveHistoryIds] = useState({ text: null, url: null, file: null, youtube: null, podcast: null, tab: null });
  const [sourceMetas, setSourceMetas] = useState({ text: null, url: null, file: null, youtube: null, podcast: null, tab: null });
  const [isCachedResult, setIsCachedResult] = useState(false);

  const currentSummary = summaries[inputMode];
  const currentFullText = fullTexts[inputMode];
  const currentChatHistory = chatHistories[inputMode] || [];
  const currentChatInput = chatInputs[inputMode] || '';
  const currentHistoryId = activeHistoryIds[inputMode];
  const currentSourceMeta = sourceMetas[inputMode];

  const loadingLabelMap = {
    text: 'Analyzing Text...',
    url: 'Fetching & Analyzing URL...',
    file: selectedFile ? `Analyzing ${selectedFile.name}...` : 'Analyzing File...',
    youtube: 'Transcribing & Analyzing Video...',
    podcast: 'Transcribing Podcast...',
    tab: 'Analyzing Current Tab...',
  };

  const latestHistoryItem = historyItems[0] || null;
  const isViewingOlderHistory = Boolean(
    currentHistoryId && latestHistoryItem && currentHistoryId !== latestHistoryItem.history_id
  );
  const isRestoringSession = Boolean(
    authToken &&
    isHistoryLoading &&
    !currentSummary &&
    sessionStorage.getItem(ACTIVE_HISTORY_STORAGE_KEY)
  );

  const [sourceDrawer, setSourceDrawer] = useState({
    isOpen: false,
    paragraphId: null,
    quote: '',
  });
  const [rightRailOpen, setRightRailOpen] = useState(true);
  const [rightRailTab, setRightRailTab] = useState('sources');

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [sharedViewMeta, setSharedViewMeta] = useState(null);

  const openCitation = useCallback((paragraphId, quote = '') => {
    setSourceDrawer((prev) => ({ ...prev, paragraphId: Number(paragraphId), quote }));
    setRightRailTab('sources');
    setRightRailOpen(true);
  }, []);

  const currentParagraphs =
    currentSummary?.paragraphs?.length > 0
      ? currentSummary.paragraphs
      : fallbackParagraphs(currentFullText);

  const summaryHeading = extractLeadingHeading(currentSummary?.summary || '');
  const cleanSummaryBody = normalizeSummaryMarkdown(currentSummary?.summary || '');

  const markdownComponents = {
    a: ({ href, children, ...props }) => {
      if (href && href.startsWith('#cite-')) {
        const pid = Number(href.replace('#cite-', ''));
        return (
          <button
            type="button"
            onClick={() => openCitation(pid)}
            className="inline-flex items-center mx-0.5 px-1.5 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-900/60 hover:bg-indigo-600 hover:text-white rounded-md transition-colors align-baseline cursor-pointer no-underline"
            title={`Inspect source paragraph P${pid}`}
          >
            {children}
          </button>
        );
      }
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
          {children}
        </a>
      );
    },
  };

  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isChatting, setIsChatting] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const fileInputRef = useRef(null);
  const audioRef = useRef(null);
  const podcastAudioRef = useRef(null);
  const ttsAbortRef = useRef(null);
  const hasRestoredSessionRef = useRef(false);

  const languages = [
    'Arabic', 'Bengali', 'Chinese (Mandarin)', 'English', 'French',
    'German', 'Gujarati', 'Hindi', 'Italian', 'Japanese',
    'Kannada', 'Korean', 'Malayalam', 'Marathi', 'Portuguese',
    'Punjabi', 'Russian', 'Spanish', 'Tamil', 'Telugu', 'Urdu'
  ];
  const lengths = ['Short', 'Detailed', 'Key points'];
  const readingLevels = ['Elementary', 'General Public', 'Academic'];

  const showToast = useCallback((message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  }, []);

  const stopSpeech = useCallback(() => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsGeneratingAudio(false);
    setIsSpeaking(false);
  }, []);

  const handleLoadSample = useCallback((sample) => {
    stopSpeech();
    const targetMode = 'text';
    setInputMode(targetMode);
    setLens(sample.lens);
    setSharedViewMeta(null);
    setIsCachedResult(false);

    const normalizedSummary = {
      ...sample.summary,
      lens: sample.lens,
      key_terms: sample.summary.key_terms || sample.summary.vocabulary || [],
      isSample: true,
    };

    setSummaries((prev) => ({ ...prev, [targetMode]: normalizedSummary }));
    setFullTexts((prev) => ({ ...prev, [targetMode]: sample.full_text || '' }));
    setSourceMetas((prev) => ({
      ...prev,
      [targetMode]: { source_type: 'sample', source_label: sample.sourceLabel },
    }));
    setActiveHistoryIds((prev) => ({ ...prev, [targetMode]: null }));
    setChatHistories((prev) => ({ ...prev, [targetMode]: [] }));
    setChatInputs((prev) => ({ ...prev, [targetMode]: '' }));
    sessionStorage.removeItem(ACTIVE_HISTORY_STORAGE_KEY);
    setCurrentPage('workspace');
    showToast(`Loaded "${sample.badge}" sample preview`);
  }, [stopSpeech, showToast]);

  const resetWorkspace = useCallback(() => {
    stopSpeech();
    setTextInput('');
    setUrlInput('');
    setYoutubeInput('');
    setPodcastInput('');
    setSelectedFile(null);
    setSharedViewMeta(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setSummaries({ text: null, url: null, file: null, youtube: null, podcast: null, tab: null });
    setFullTexts({ text: '', url: '', file: '', youtube: '', podcast: '', tab: '' });
    setChatHistories({ text: [], url: [], file: [], youtube: [], podcast: [], tab: [] });
    setChatInputs({ text: '', url: '', file: '', youtube: '', podcast: '', tab: '' });
    setActiveHistoryIds({ text: null, url: null, file: null, youtube: null, podcast: null, tab: null });
    setSourceMetas({ text: null, url: null, file: null, youtube: null, podcast: null, tab: null });
    setIsCachedResult(false);
    sessionStorage.removeItem(ACTIVE_HISTORY_STORAGE_KEY);
  }, [stopSpeech]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('ai_auth_token');
    localStorage.removeItem('ai_auth_email');
    setAuthToken('');
    setUserEmail('');
    setHistoryItems([]);
    setIsHistoryOpen(false);
    hasRestoredSessionRef.current = false;
    resetWorkspace();
    setCurrentPage('dashboard');
    showToast('Signed out');
  }, [resetWorkspace, showToast]);

  const handleSelectHistoryItem = useCallback((item, shouldNavigate = true) => {
  stopSpeech();
  const targetTab = ['text', 'url', 'file', 'youtube', 'podcast'].includes(item.source_type)
    ? item.source_type
    : 'text';
  setInputMode(targetTab);
  setLanguage(item.language);
  setSummaryLength(item.length);
  setReadingLevel(item.reading_level);
  setLens(item.lens || 'quick_brief');

  if (targetTab === 'url') setUrlInput(item.source_label || '');
  if (targetTab === 'text') setTextInput(item.full_text || '');
  if (targetTab === 'youtube') setYoutubeInput(item.source_meta?.source_url || item.source_label || '');
  if (targetTab === 'podcast') setPodcastInput(item.source_meta?.source_url || '');

  setSummaries((prev) => ({ ...prev, [targetTab]: item.summary_data }));
  setFullTexts((prev) => ({ ...prev, [targetTab]: item.full_text || '' }));
  setChatHistories((prev) => ({ ...prev, [targetTab]: item.chat_history || [] }));
  setActiveHistoryIds((prev) => ({ ...prev, [targetTab]: item.history_id }));
  setSourceMetas((prev) => ({ ...prev, [targetTab]: item.source_meta || null }));
  setIsCachedResult(true);
  setIsHistoryOpen(false);
  sessionStorage.setItem(ACTIVE_HISTORY_STORAGE_KEY, String(item.history_id));

  if (shouldNavigate) {
    setCurrentPage('workspace');
  }
}, [stopSpeech]);

  const fetchHistory = useCallback(async (tokenToUse = authToken) => {
    if (!tokenToUse) return;
    setIsHistoryLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/history`, {
        headers: { Authorization: `Bearer ${tokenToUse}` },
      });
      if (response.status === 401) {
        handleLogout();
        return;
      }
      if (!response.ok) throw new Error('Failed to load history');
      const data = await response.json();
      setHistoryItems(data);

     if (!hasRestoredSessionRef.current) {
  hasRestoredSessionRef.current = true;
  const savedId = sessionStorage.getItem(ACTIVE_HISTORY_STORAGE_KEY);
  if (savedId) {
    const match = data.find((item) => String(item.history_id) === savedId);
    if (match) handleSelectHistoryItem(match, false); // restore data silently, don't hijack page
  }
}
    } catch {
      showToast('Could not load saved history', 'error');
    } finally {
      setIsHistoryLoading(false);
    }
  }, [authToken, handleLogout, handleSelectHistoryItem, showToast]);

  useEffect(() => {
    if (authToken) fetchHistory(authToken);
  }, [authToken, fetchHistory]);

  useEffect(() => {
    localStorage.setItem('ai_pref_lang', language);
    localStorage.setItem('ai_pref_len', summaryLength);
    localStorage.setItem('ai_pref_level', readingLevel);
    localStorage.setItem('ai_pref_lens', lens);
  }, [language, summaryLength, readingLevel, lens]);

  useEffect(() => {
    if (window.chrome && chrome.storage) {
      chrome.storage.local.get(['ai_ext_mode', 'ai_ext_text', 'ai_ext_url'], (result) => {
        if (result.ai_ext_mode) {
          setInputMode(result.ai_ext_mode);
          if (result.ai_ext_text) setTextInput(result.ai_ext_text);
          if (result.ai_ext_url) setUrlInput(result.ai_ext_url);
          chrome.storage.local.remove(['ai_ext_mode', 'ai_ext_text', 'ai_ext_url']);
          setCurrentPage('new-analysis');
        }
      });
    }
  }, []);

  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('s');
    if (!slug) return;

    setIsLoading(true);
    fetch(`${API_BASE}/api/share/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Shared link not found or expired');
        return res.json();
      })
      .then((data) => {
        setInputMode('text');
        setLanguage(data.language || 'English');
        setSummaryLength(data.length || 'Short');
        setReadingLevel(data.reading_level || 'General Public');
        setLens(data.lens || 'quick_brief');
        setSummaries((prev) => ({ ...prev, text: data.summary_data }));
        setFullTexts((prev) => ({ ...prev, text: data.full_text || '' }));
        setSourceMetas((prev) => ({ ...prev, text: data.source_meta || null }));
        setSharedViewMeta({
          slug: data.slug,
          source_label: data.source_label,
          source_type: data.source_type,
        });
        setIsCachedResult(true);
        setCurrentPage('workspace');
      })
      .catch((err) => {
        showToast(err.message || 'Could not load shared summary', 'error');
      })
      .finally(() => setIsLoading(false));
  }, [showToast]);

  useEffect(() => {
    return () => stopSpeech();
  }, [currentSummary, inputMode, stopSpeech]);

  const handleAuthSuccess = ({ token, email }) => {
    localStorage.setItem('ai_auth_token', token);
    localStorage.setItem('ai_auth_email', email);
    hasRestoredSessionRef.current = true;
    setAuthToken(token);
    setUserEmail(email);
    showToast(`Signed in as ${email}`);
  };

  const handleDeleteHistoryItem = async (historyId) => {
    if (!authToken) return;
    try {
      const response = await fetch(`${API_BASE}/api/history/${historyId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!response.ok) throw new Error('Delete failed');

      setHistoryItems((prev) => prev.filter((item) => item.history_id !== historyId));
      setActiveHistoryIds((prev) => {
        const updated = { ...prev };
        Object.keys(updated).forEach((key) => {
          if (updated[key] === historyId) updated[key] = null;
        });
        return updated;
      });
      if (sessionStorage.getItem(ACTIVE_HISTORY_STORAGE_KEY) === String(historyId)) {
        sessionStorage.removeItem(ACTIVE_HISTORY_STORAGE_KEY);
      }
      showToast('Removed from history');
    } catch {
      showToast('Failed to delete history item', 'error');
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) setSelectedFile(e.target.files[0]);
  };

  const handleCopy = async () => {
    if (!cleanSummaryBody) return;
    try {
      await navigator.clipboard.writeText(cleanSummaryBody);
      setCopied(true);
      showToast('Summary copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Failed to copy text', 'error');
    }
  };

  const handleSpeak = async () => {
    if (!cleanSummaryBody) return;
    if (isSpeaking || isGeneratingAudio) {
      stopSpeech();
      return;
    }

    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setIsGeneratingAudio(true);

    try {
      const response = await fetch(`${API_BASE}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanSummaryBody, language }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('TTS request failed');

      const audioBlob = await response.blob();
      if (controller.signal.aborted) return;

      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        audioRef.current = null;
        setIsSpeaking(false);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(audioUrl);
        audioRef.current = null;
        setIsSpeaking(false);
        showToast('Audio playback failed', 'error');
      };

      audioRef.current = audio;
      ttsAbortRef.current = null;
      setIsGeneratingAudio(false);
      setIsSpeaking(true);
      await audio.play();
    } catch (err) {
      if (err.name !== 'AbortError') showToast('Could not generate audio', 'error');
      setIsGeneratingAudio(false);
      setIsSpeaking(false);
    }
  };

  const handleDownloadTxt = () => {
    if (!currentSummary) return;
    const element = document.createElement('a');
    const file = new Blob([cleanSummaryBody], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = `${language}_Summary.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    showToast('TXT file downloaded successfully!');
  };

  const handleDownloadPdf = () => {
    if (!currentSummary) return;
    const summaryEl = document.getElementById('summary-content');
    if (!summaryEl) return;

    const isRtl = ['Arabic', 'Urdu'].includes(language);
    const fileTitle = `${language}_Dashboard`;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html lang="en" dir="${isRtl ? 'rtl' : 'ltr'}">
        <head>
          <meta charset="UTF-8" />
          <title>${fileTitle}</title>
          <style>
            @page { margin: 18mm; size: A4; }
            body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif; color: #1e293b; line-height: 1.65; margin: 0; padding: 0; }
            .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 20px; }
            .header h1 { margin: 0 0 4px 0; font-size: 22px; color: #2563eb; }
            .header p { margin: 0; font-size: 13px; color: #64748b; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${language} Analysis</h1>
            <p>${summaryLength} • ${readingLevel}</p>
          </div>
          <div class="content">${summaryEl.querySelector('.prose')?.innerHTML || ''}</div>
        </body>
      </html>
    `);
    doc.close();
    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 250);
  };

  const handleDismiss = () => {
    setSummaries((prev) => ({ ...prev, [inputMode]: null }));
    setFullTexts((prev) => ({ ...prev, [inputMode]: '' }));
    setChatHistories((prev) => ({ ...prev, [inputMode]: [] }));
    setChatInputs((prev) => ({ ...prev, [inputMode]: '' }));
    setActiveHistoryIds((prev) => ({ ...prev, [inputMode]: null }));
    setSourceMetas((prev) => ({ ...prev, [inputMode]: null }));
    setIsCachedResult(false);
    setSharedViewMeta(null);
    sessionStorage.removeItem(ACTIVE_HISTORY_STORAGE_KEY);
    stopSpeech();
    setCurrentPage('new-analysis');
  };

  const handleNewAnalysis = () => {
    setSharedViewMeta(null);
    if (window.location.search.includes('s=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    resetWorkspace();
    setCurrentPage('new-analysis');
  };

  const handleLanguageChange = (e) => {
    const newLang = e.target.value;
    setLanguage(newLang);
    if (currentPage === 'workspace' && currentSummary && !currentSummary.isSample && !isLoading) {
      handleSummarize(newLang, summaryLength, readingLevel, lens);
    }
  };

  const handleLengthChange = (newLen) => {
    setSummaryLength(newLen);
    if (currentPage === 'workspace' && currentSummary && !currentSummary.isSample && !isLoading) {
      handleSummarize(language, newLen, readingLevel, lens);
    }
  };

  const handleLevelChange = (newLevel) => {
    setReadingLevel(newLevel);
    if (currentPage === 'workspace' && currentSummary && !currentSummary.isSample && !isLoading) {
      handleSummarize(language, summaryLength, newLevel, lens);
    }
  };

  const handleLensChange = (newLens) => {
    setLens(newLens);
    if (currentSummary?.isSample) {
      const matchingSample = SAMPLE_ANALYSES.find((s) => s.lens === newLens);
      if (matchingSample) handleLoadSample(matchingSample);
      return;
    }
    if (currentPage === 'workspace' && currentSummary && !isLoading) {
      handleSummarize(language, summaryLength, readingLevel, newLens);
    }
  };

  const handleSummarize = async (
    targetLanguage = language,
    targetLength = summaryLength,
    targetLevel = readingLevel,
    targetLens = lens
  ) => {
    if (inputMode === 'text' && !textInput.trim()) return;
    if (inputMode === 'url' && !urlInput.trim()) return;
    if (inputMode === 'file' && !selectedFile) return;
    if (inputMode === 'youtube' && !youtubeInput.trim()) return;
    if (inputMode === 'podcast' && !podcastInput.trim()) return;

    stopSpeech();
    setIsLoading(true);
    setCopied(false);
    setIsCachedResult(false);
    setCurrentPage('workspace');

    setSummaries((prev) => ({ ...prev, [inputMode]: null }));
    setChatHistories((prev) => ({ ...prev, [inputMode]: [] }));
    setActiveHistoryIds((prev) => ({ ...prev, [inputMode]: null }));
    setSourceMetas((prev) => ({ ...prev, [inputMode]: null }));

    const requestHeaders = {
      'X-Visitor-Id': getVisitorId(),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    };

    try {
      let response;
      if (inputMode === 'tab') {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
        const extraction = await new Promise((resolve) => {
          chrome.tabs.sendMessage(tab.id, { action: 'EXTRACT_TEXT' }, resolve);
        });

        if (extraction?.isYouTube && extraction?.url) {
          response = await fetch(`${API_BASE}/api/summarize/youtube`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...requestHeaders },
            body: JSON.stringify({
              url: extraction.url,
              video_title: extraction.title || null,
              transcript_segments: extraction.segments || null,
              target_language: targetLanguage,
              length_format: targetLength,
              reading_level: targetLevel,
              lens: targetLens,
            }),
          });
        } else {
          if (!extraction || !extraction.text) throw new Error('Could not read text from this page.');
          response = await fetch(`${API_BASE}/api/summarize/text`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...requestHeaders },
            body: JSON.stringify({
              content: extraction.text,
              target_language: targetLanguage,
              length_format: targetLength,
              reading_level: targetLevel,
              lens: targetLens,
            }),
          });
        }
      } else if (inputMode === 'text') {
        response = await fetch(`${API_BASE}/api/summarize/text`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...requestHeaders },
          body: JSON.stringify({
            content: textInput,
            target_language: targetLanguage,
            length_format: targetLength,
            reading_level: targetLevel,
            lens: targetLens,
          }),
        });
      } else if (inputMode === 'youtube' || (inputMode === 'url' && isYouTubeUrlString(urlInput))) {
        const ytUrl = inputMode === 'youtube' ? youtubeInput : urlInput;
        response = await fetch(`${API_BASE}/api/summarize/youtube`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...requestHeaders },
          body: JSON.stringify({
            url: ytUrl,
            target_language: targetLanguage,
            length_format: targetLength,
            reading_level: targetLevel,
            lens: targetLens,
          }),
        });
      } else if (inputMode === 'podcast') {
        response = await fetch(`${API_BASE}/api/summarize/podcast`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...requestHeaders },
          body: JSON.stringify({
            url: podcastInput,
            target_language: targetLanguage,
            length_format: targetLength,
            reading_level: targetLevel,
            lens: targetLens,
          }),
        });
      } else if (inputMode === 'url') {
        response = await fetch(`${API_BASE}/api/summarize/url`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...requestHeaders },
          body: JSON.stringify({
            url: urlInput,
            target_language: targetLanguage,
            length_format: targetLength,
            reading_level: targetLevel,
            lens: targetLens,
          }),
        });
      } else if (inputMode === 'file') {
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('target_language', targetLanguage);
        formData.append('length_format', targetLength);
        formData.append('reading_level', targetLevel);
        formData.append('lens', targetLens);
        response = await fetch(`${API_BASE}/api/summarize/file`, {
          method: 'POST',
          headers: requestHeaders,
          body: formData,
        });
      }

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.detail || 'Failed to generate summary from backend');
      }

      const data = await response.json();
      const cleanJsonStr = data.summary.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsedData = JSON.parse(cleanJsonStr);

      setSummaries((prev) => ({ ...prev, [inputMode]: parsedData }));
      setFullTexts((prev) => ({ ...prev, [inputMode]: data.full_text }));
      setChatHistories((prev) => ({ ...prev, [inputMode]: data.chat_history || [] }));
      setActiveHistoryIds((prev) => ({ ...prev, [inputMode]: data.history_id || null }));
      setSourceMetas((prev) => ({ ...prev, [inputMode]: data.source_meta || null }));
      setIsCachedResult(Boolean(data.cached));

      if (data.history_id) {
        sessionStorage.setItem(ACTIVE_HISTORY_STORAGE_KEY, String(data.history_id));
      } else {
        sessionStorage.removeItem(ACTIVE_HISTORY_STORAGE_KEY);
      }

      showToast(data.cached ? 'Loaded instantly from cache!' : 'Intelligence Dashboard generated!');
      if (authToken) fetchHistory(authToken);
    } catch (error) {
      setSummaries((prev) => ({
        ...prev,
        [inputMode]: {
          summary: 'Failed to parse structured AI response. Please try again.',
          sentiment: 'Error',
          tone: 'Error',
          key_terms: [],
        },
      }));
      showToast(error?.message || 'Analysis encountered an issue', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    if (!currentChatInput.trim() || !currentFullText) return;

    const userQuestion = currentChatInput.trim();
    const targetMode = inputMode;
    const targetHistoryId = currentHistoryId;

    setChatInputs((prev) => ({ ...prev, [targetMode]: '' }));
    setChatHistories((prev) => ({
      ...prev,
      [targetMode]: [...(prev[targetMode] || []), { role: 'user', content: userQuestion }],
    }));

    if (currentSummary?.isSample) {
      setChatHistories((prev) => ({
        ...prev,
        [targetMode]: [
          ...(prev[targetMode] || []),
          {
            role: 'ai',
            content:
              'This is an offline sample preview—live Q&A is disabled on sample data [P1]. Run **Analyze & Summarize** on your own source to chat with the backend.',
          },
        ],
      }));
      return;
    }

    setIsChatting(true);
    try {
      const authHeaders = authToken ? { Authorization: `Bearer ${authToken}` } : {};
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          article_text: currentFullText,
          question: userQuestion,
          language,
          history_id: targetHistoryId,
        }),
      });
      const data = await response.json();

      if (response.ok && data.answer) {
        setChatHistories((prev) => ({
          ...prev,
          [targetMode]: [...(prev[targetMode] || []), { role: 'ai', content: data.answer }],
        }));
      } else {
        setChatHistories((prev) => ({
          ...prev,
          [targetMode]: [...(prev[targetMode] || []), { role: 'ai', content: `Error: ${data.detail || 'Could not fetch answer.'}` }],
        }));
      }
    } catch {
      setChatHistories((prev) => ({
        ...prev,
        [targetMode]: [...(prev[targetMode] || []), { role: 'ai', content: 'Sorry, I encountered a network error.' }],
      }));
      showToast('Chat failed', 'error');
    } finally {
      setIsChatting(false);
    }
  };

  const hasExtensionTabs = Boolean(typeof window !== 'undefined' && window.chrome && window.chrome.tabs);
  const isSubmitDisabled =
    isLoading ||
    (inputMode === 'text' && !textInput.trim()) ||
    (inputMode === 'url' && !urlInput.trim()) ||
    (inputMode === 'youtube' && !youtubeInput.trim()) ||
    (inputMode === 'podcast' && !podcastInput.trim()) ||
    (inputMode === 'file' && !selectedFile) ||
    (inputMode === 'tab' && !hasExtensionTabs);

  const textWordCount = textInput.trim() ? textInput.trim().split(/\s+/).length : 0;
  const textReadMinutes = Math.max(1, Math.ceil(textWordCount / 220));
  const activeLoadingLabel = loadingLabelMap[inputMode] || 'Analyzing...';

  const modeTabs = [
    { id: 'text', label: 'Paste Text', Icon: FileText, active: 'text-indigo-600 dark:text-indigo-400' },
    { id: 'url', label: 'Article URL', Icon: LinkIcon, active: 'text-indigo-600 dark:text-indigo-400' },
    { id: 'file', label: 'Upload File', Icon: Upload, active: 'text-indigo-600 dark:text-indigo-400' },
    { id: 'youtube', label: 'YouTube', Icon: Video, active: 'text-rose-600 dark:text-rose-400' },
    { id: 'podcast', label: 'Podcast', Icon: Mic, active: 'text-violet-600 dark:text-violet-400' },
    ...(hasExtensionTabs
      ? [{ id: 'tab', label: 'Current Tab', Icon: Monitor, active: 'text-indigo-600 dark:text-indigo-400' }]
      : []),
  ];

  const handleQuickSourceSelect = (mode) => {
    setInputMode(mode);
    setCurrentPage('new-analysis');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#111827] text-slate-800 dark:text-slate-100 font-sans transition-colors duration-200">
      <SidebarNav
        currentPage={currentPage}
      onNavigate={(page) => setCurrentPage(page)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        authToken={authToken}
        userEmail={userEmail}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
        historyCount={historyItems.length}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Global Slim Header */}
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">Workspace</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                {PAGE_TITLES[currentPage] || 'Article Intelligence'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNewAnalysis}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Analysis</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {currentPage === 'dashboard' && (
            <DashboardView
              historyItems={historyItems}
              sampleItems={SAMPLE_ANALYSES}
              onStartNewAnalysis={() => setCurrentPage('new-analysis')}
              onQuickSourceSelect={handleQuickSourceSelect}
              onOpenLibrary={() => setCurrentPage('library')}
              onSelectHistoryItem={handleSelectHistoryItem}
              onSelectSample={handleLoadSample}
            />
          )}

          {currentPage === 'library' && (
            <ResearchLibraryView
              historyItems={historyItems}
              sampleItems={SAMPLE_ANALYSES}
              onOpenHistoryItem={handleSelectHistoryItem}
              onDeleteHistoryItem={handleDeleteHistoryItem}
              onOpenSample={handleLoadSample}
              onToast={showToast}
            />
          )}

          {currentPage === 'collections' && (
            <CollectionsView
              historyItems={historyItems}
              onOpenHistoryItem={handleSelectHistoryItem}
              onToast={showToast}
            />
          )}

          {currentPage === 'compare' && (
            <CrossDocumentView
              apiBase={API_BASE}
              authToken={authToken}
              historyItems={historyItems}
              language={language}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onToast={showToast}
            />
          )}

          {currentPage === 'repurpose' && (
            <RepurposeStudioView
              currentSummary={currentSummary}
              historyItems={historyItems}
              sampleItems={SAMPLE_ANALYSES}
              language={language}
              onToast={showToast}
            />
          )}

          {(currentPage === 'integrations' || currentPage === 'extension') && (
  <IntegrationsView
    apiBase={API_BASE}
    authToken={authToken}
    activeSection={currentPage === 'extension' ? 'extension' : 'webhooks'}
    onSelectSection={(sec) => setCurrentPage(sec === 'extension' ? 'extension' : 'integrations')}
    onOpenAuth={() => setIsAuthModalOpen(true)}
    onToast={showToast}
  />
)}

          {currentPage === 'settings' && (
            <SettingsView
              authToken={authToken}
              userEmail={userEmail}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onLogout={handleLogout}
              theme={theme}
              onToggleTheme={toggleTheme}
              language={language}
              onLanguageChange={handleLanguageChange}
              summaryLength={summaryLength}
              onLengthChange={handleLengthChange}
              readingLevel={readingLevel}
              onLevelChange={handleLevelChange}
              onToast={showToast}
            />
          )}

          {currentPage === 'new-analysis' && (
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">New Analysis</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Paste text, drop a PDF or audio file, or analyze a URL, YouTube video, or podcast.
                </p>
              </div>

              <div className="rounded-3xl bg-white dark:bg-[#182235] border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6">
                <div
                  className={`grid grid-cols-2 sm:grid-cols-3 ${
                    hasExtensionTabs ? 'md:grid-cols-6' : 'md:grid-cols-5'
                  } gap-1.5 mb-6 p-1.5 rounded-2xl bg-slate-100 dark:bg-[#0D1424] border border-slate-200/80 dark:border-slate-800`}
                >
                  {modeTabs.map(({ id, label, Icon, active }) => {
                    const isActive = inputMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setInputMode(id)}
                        className={`py-2.5 px-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-all ${
                          isActive
                            ? `bg-white dark:bg-[#202D42] ${active} shadow-xs font-semibold`
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mb-6">
                  {inputMode === 'tab' && (
                    <div className="w-full h-40 border-2 border-dashed border-indigo-200 dark:border-indigo-800/70 rounded-2xl flex flex-col items-center justify-center bg-indigo-50/40 dark:bg-indigo-950/20">
                      <Monitor className="w-8 h-8 text-indigo-500 mb-2" />
                      <p className="text-slate-700 dark:text-slate-200 font-medium text-sm">Ready to analyze the current browser tab</p>
                    </div>
                  )}

                  {inputMode === 'text' && (
                    <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1424] focus-within:ring-2 focus-within:ring-indigo-500">
                      <textarea
                        className="block w-full h-44 p-4 pr-12 bg-transparent text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none resize-none text-sm leading-relaxed"
                        placeholder="Paste an article, research draft, transcript, or policy excerpt..."
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                      />
                      {textInput && (
                        <button
                          type="button"
                          onClick={() => setTextInput('')}
                          className="absolute top-3 right-3 p-1.5 text-slate-400 hover:text-rose-500 rounded-lg"
                          title="Clear text"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                      <div className="flex items-center justify-between px-4 py-2 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500">
                        <span>{textWordCount > 0 ? `${textWordCount.toLocaleString()} words • ~${textReadMinutes} min read` : 'Supports [P#] citation grounding'}</span>
                      </div>
                    </div>
                  )}

                  {inputMode === 'url' && (
                    <input
                      type="url"
                      className="w-full p-4 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 dark:bg-[#0D1424] text-sm"
                      placeholder="https://example.com/article"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                    />
                  )}

                  {inputMode === 'youtube' && (
                    <input
                      type="url"
                      className="w-full p-4 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 bg-slate-50 dark:bg-[#0D1424] text-sm"
                      placeholder="https://www.youtube.com/watch?v=..."
                      value={youtubeInput}
                      onChange={(e) => setYoutubeInput(e.target.value)}
                    />
                  )}

                  {inputMode === 'podcast' && (
                    <input
                      type="url"
                      className="w-full p-4 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-violet-500 bg-slate-50 dark:bg-[#0D1424] text-sm"
                      placeholder="Direct audio URL (.mp3, .m4a, .wav) or Podcast RSS feed XML URL"
                      value={podcastInput}
                      onChange={(e) => setPodcastInput(e.target.value)}
                    />
                  )}

                  {inputMode === 'file' && (
                    <div
                      onClick={() => !selectedFile && fileInputRef.current?.click()}
                      className="w-full h-40 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl flex flex-col items-center justify-center bg-slate-50 dark:bg-[#0D1424] cursor-pointer"
                    >
                      {selectedFile ? (
                        <div className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-[#182235] border border-slate-200 dark:border-slate-700 rounded-xl text-sm">
                          <FileText className="w-4 h-4 text-indigo-500" />
                          <span>{selectedFile.name}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedFile(null);
                              if (fileInputRef.current) fileInputRef.current.value = '';
                            }}
                            className="p-1 text-slate-400 hover:text-rose-500"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <Upload className="w-6 h-6 text-indigo-500 mb-2" />
                          <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">Click to select PDF, DOCX, TXT, or audio file</p>
                        </>
                      )}
                      <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".txt,.pdf,.docx,.doc,.mp3,.m4a,.wav,.ogg,.webm,.flac" />
                    </div>
                  )}
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-semibold mb-2.5 text-slate-700 dark:text-slate-200">Analysis Lens</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {LENS_OPTIONS.map((opt) => {
                      const LensIcon = opt.Icon;
                      const isSelected = lens === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setLens(opt.id)}
                          className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                            isSelected
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 dark:border-indigo-500 text-indigo-900 dark:text-indigo-100'
                              : 'bg-white dark:bg-[#0D1424]/70 border-slate-200 dark:border-slate-800 hover:border-indigo-300'
                          }`}
                        >
                          <LensIcon className={`w-4 h-4 mt-0.5 shrink-0 ${isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold leading-tight truncate">{opt.label}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{opt.subtitle}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 pb-6 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <Globe className="w-3.5 h-3.5 text-indigo-500" /> Language
                    </label>
                    <select value={language} onChange={handleLanguageChange} className="w-full p-2.5 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-[#0D1424] text-sm">
                      {languages.map((lang) => <option key={lang} value={lang}>{lang}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5 text-slate-600 dark:text-slate-300">Length</label>
                    <div className="flex gap-2">
                      {lengths.map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={() => setSummaryLength(len)}
                          className={`flex-1 py-2.5 text-xs rounded-xl border font-semibold ${
                            summaryLength === len
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 text-indigo-700 dark:text-indigo-300'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {len}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <Brain className="w-3.5 h-3.5 text-indigo-500" /> Reading Level
                    </label>
                    <select value={readingLevel} onChange={(e) => setReadingLevel(e.target.value)} className="w-full p-2.5 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-[#0D1424] text-sm">
                      {readingLevels.map((level) => <option key={level} value={level}>{level}</option>)}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSummarize()}
                  disabled={isSubmitDisabled}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  {isLoading ? (
                    <><Loader2 className="w-5 h-5 animate-spin" /><span>{activeLoadingLabel}</span></>
                  ) : (
                    <><span>Analyze &amp; Summarize</span><ArrowRight className="w-5 h-5" /></>
                  )}
                </button>
              </div>
            </div>
          )}

          {currentPage === 'workspace' && (
            <div className="space-y-4">
              {(isLoading || isRestoringSession) && (
                <div className="bg-white dark:bg-[#182235] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 animate-pulse">
                  <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-4" />
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full mb-2" />
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
                </div>
              )}

              {!currentSummary && !isLoading && !isRestoringSession && (
                <div className="bg-white dark:bg-[#182235] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">No active analysis open</p>
                  <button
                    type="button"
                    onClick={() => setCurrentPage('new-analysis')}
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                  >
                    Start New Analysis
                  </button>
                </div>
              )}

              {currentSummary && !isLoading && (
                <div className="space-y-3">
                  {isViewingOlderHistory && (
                    <div className="px-4 py-2 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-indigo-800 dark:text-indigo-200 font-medium">
                        Viewing an older saved analysis from your history
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectHistoryItem(latestHistoryItem)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 font-semibold text-indigo-700 dark:text-indigo-200"
                      >
                        <ArrowLeft className="w-3 h-3" /> Back to Latest
                      </button>
                    </div>
                  )}

                  <AnalysisWorkspace
                    title={
                      sharedViewMeta?.source_label ||
                      (inputMode === 'url' ? urlInput : inputMode === 'youtube' ? youtubeInput : null) ||
                      `${language} Analysis`
                    }
                    sourceType={sharedViewMeta?.source_type || inputMode}
                    language={language}
                    lens={currentSummary.lens || lens}
                    summaryLength={summaryLength}
                    readingLevel={readingLevel}
                    summaryData={currentSummary}
                    isCachedResult={isCachedResult}
                    summaryHeading={summaryHeading}
                    cleanSummaryBody={cleanSummaryBody}
                    markdownComponents={markdownComponents}
                    linkifyCitations={linkifyCitations}
                    paragraphs={currentParagraphs}
                    sourceMeta={currentSourceMeta}
                    podcastAudioRef={podcastAudioRef}
                    rightPanelOpen={rightRailOpen}
                    onToggleRightPanel={() => setRightRailOpen((prev) => !prev)}
                    onCloseRightPanel={() => setRightRailOpen(false)}
                    rightPanelTab={rightRailTab}
                    onRightPanelTabChange={setRightRailTab}
                    activeParagraphId={sourceDrawer.paragraphId}
                    activeQuote={sourceDrawer.quote}
                    onSelectCitation={(pid, quote) => openCitation(pid, quote)}
                    onSelectParagraph={(pid) =>
                      setSourceDrawer((prev) => ({ ...prev, paragraphId: Number(pid), quote: '' }))
                    }
                    chatHistory={currentChatHistory}
                    chatInput={currentChatInput}
                    onChatInputChange={(val) =>
                      setChatInputs((prev) => ({ ...prev, [inputMode]: val }))
                    }
                    onChatSubmit={handleChatSubmit}
                    isChatting={isChatting}
                    isGeneratingAudio={isGeneratingAudio}
                    isSpeaking={isSpeaking}
                    onSpeak={handleSpeak}
                    onDownloadTxt={handleDownloadTxt}
                    onDownloadPdf={handleDownloadPdf}
                    onCopy={handleCopy}
                    copied={copied}
                    onShare={() => setIsShareModalOpen(true)}
                    onClear={handleDismiss}
                    onBackToLibrary={() => setCurrentPage('library')}
                    onCopySuccess={(msg) => showToast(msg)}
                  />
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        apiBase={API_BASE}
        onAuthSuccess={handleAuthSuccess}
      />

      <HistorySidebar
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        items={historyItems}
        isLoading={isHistoryLoading}
        activeHistoryId={currentHistoryId}
        onSelect={handleSelectHistoryItem}
        onDelete={handleDeleteHistoryItem}
        onCompareSelected={(ids) => {
          setCompareIds(ids);
          setIsCompareOpen(true);
        }}
      />

      <ShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        apiBase={API_BASE}
        authToken={authToken}
        historyId={currentHistoryId}
        summaryData={currentSummary}
        sourceLabel={sharedViewMeta?.source_label || urlInput || youtubeInput || `${language} Analysis`}
        sourceType={sharedViewMeta?.source_type || inputMode}
        language={language}
        length={summaryLength}
        readingLevel={readingLevel}
        lens={currentSummary?.lens || lens}
        sourceMeta={currentSourceMeta}
        onToast={showToast}
      />

      <CompareModal
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        apiBase={API_BASE}
        authToken={authToken}
        historyIds={compareIds}
        language={language}
        onToast={showToast}
      />

      <SourceDrawer
        isOpen={sourceDrawer.isOpen}
        onClose={() => setSourceDrawer({ isOpen: false, paragraphId: null, quote: '' })}
        paragraphs={currentParagraphs}
        activeParagraphId={sourceDrawer.paragraphId}
        activeQuote={sourceDrawer.quote}
        citations={currentSummary?.citations || []}
        sourceMeta={currentSourceMeta}
        onSelectParagraph={(pid) =>
          setSourceDrawer((prev) => ({ ...prev, paragraphId: Number(pid), quote: '' }))
        }
      />

      {toast.show && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center bg-slate-800 text-white px-5 py-3.5 rounded-xl shadow-xl">
          <span className="font-medium text-sm">{toast.message}</span>
        </div>
      )}
    </div>
  );
}