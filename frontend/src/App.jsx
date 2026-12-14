import { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  FileText, Link as LinkIcon, Upload, Globe, ArrowRight, ArrowLeft, Plus, Copy, Check, Loader2,
  Volume2, Square, FileDown, Sparkles, CheckCircle2, XCircle, Brain, Activity, BookOpen,
  MessageSquare, Send, Trash2, X, Monitor, LogIn, LogOut, History, Zap, ShieldCheck, Video, Mic, Play, Sun, Moon, Share2
} from 'lucide-react';
import AuthModal from './components/AuthModal';
import HistorySidebar from './components/HistorySidebar';
import MetricsStrip from './components/MetricsStrip';
import SourceDrawer from './components/SourceDrawer';
import AuditPanel from './components/AuditPanel';
import EntitiesPanel from './components/EntitiesPanel';
import ArgumentMindMap from './components/ArgumentMindMap';
import LensDashboard, { LENS_OPTIONS, LENS_LABEL_MAP } from './components/LensDashboard';
import ShareModal from './components/ShareModal';
import CompareModal from './components/CompareModal';

import { SAMPLE_ANALYSES } from './data/sampleAnalyses';

const API_BASE = import.meta.env.DEV
  ? 'http://127.0.0.1:8000'
  : 'https://article-intelligence-api.onrender.com';

const ACTIVE_HISTORY_STORAGE_KEY = 'ai_active_history_id';
const VISITOR_ID_STORAGE_KEY = 'ai_visitor_id';
const SESSION_VISIT_TRACKED_KEY = 'ai_visit_tracked';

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
  const [inputMode, setInputMode] = useState('text');

  // Auth & History state
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('ai_auth_token') || '');
  const [userEmail, setUserEmail] = useState(() => localStorage.getItem('ai_auth_email') || '');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);

  // Initialize preferences from LocalStorage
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

  // Track one page_visit per browser session (authenticated vs guest determined by token)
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

  // Input fields
  const [textInput, setTextInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [youtubeInput, setYoutubeInput] = useState('');
  const [podcastInput, setPodcastInput] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);

  // Object-based states to save results independently for each tab
  const [summaries, setSummaries] = useState({ text: null, url: null, file: null, youtube: null, podcast: null, tab: null });
  const [fullTexts, setFullTexts] = useState({ text: '', url: '', file: '', youtube: '', podcast: '', tab: '' });
  const [chatHistories, setChatHistories] = useState({ text: [], url: [], file: [], youtube: [], podcast: [], tab: [] });
  const [chatInputs, setChatInputs] = useState({ text: '', url: '', file: '', youtube: '', podcast: '', tab: '' });
  const [activeHistoryIds, setActiveHistoryIds] = useState({ text: null, url: null, file: null, youtube: null, podcast: null, tab: null });
  const [sourceMetas, setSourceMetas] = useState({ text: null, url: null, file: null, youtube: null, podcast: null, tab: null });
  const [isCachedResult, setIsCachedResult] = useState(false);

  // Helper variables for the currently active tab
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

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [sharedViewMeta, setSharedViewMeta] = useState(null);

  const openCitation = useCallback((paragraphId, quote = '') => {
    setSourceDrawer({ isOpen: true, paragraphId: Number(paragraphId), quote });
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
            className="inline-flex items-center mx-0.5 px-1.5 py-0.5 text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/60 hover:bg-blue-600 hover:text-white rounded-md transition-colors align-baseline cursor-pointer no-underline"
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
  const resultsRef = useRef(null);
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
      [targetMode]: {
        source_type: 'sample',
        source_label: sample.sourceLabel,
      },
    }));
    setActiveHistoryIds((prev) => ({ ...prev, [targetMode]: null }));
    setChatHistories((prev) => ({ ...prev, [targetMode]: [] }));
    setChatInputs((prev) => ({ ...prev, [targetMode]: '' }));
    sessionStorage.removeItem(ACTIVE_HISTORY_STORAGE_KEY);

    showToast(`Loaded "${sample.badge}" sample preview`);
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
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
    showToast('Signed out');
  }, [resetWorkspace, showToast]);

  const handleSelectHistoryItem = useCallback((item, shouldScroll = true) => {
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

    setSummaries(prev => ({ ...prev, [targetTab]: item.summary_data }));
    setFullTexts(prev => ({ ...prev, [targetTab]: item.full_text || '' }));
    setChatHistories(prev => ({ ...prev, [targetTab]: item.chat_history || [] }));
    setActiveHistoryIds(prev => ({ ...prev, [targetTab]: item.history_id }));
    setSourceMetas(prev => ({ ...prev, [targetTab]: item.source_meta || null }));
    setIsCachedResult(true);
    setIsHistoryOpen(false);
    sessionStorage.setItem(ACTIVE_HISTORY_STORAGE_KEY, String(item.history_id));

    if (shouldScroll) {
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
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
          const match = data.find(item => String(item.history_id) === savedId);
          if (match) handleSelectHistoryItem(match, false);
        }
      }
    } catch {
      showToast('Could not load saved history', 'error');
    } finally {
      setIsHistoryLoading(false);
    }
  }, [authToken, handleLogout, handleSelectHistoryItem, showToast]);

  useEffect(() => {
    if (authToken) {
      fetchHistory(authToken);
    }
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
      })
      .catch((err) => {
        showToast(err.message || 'Could not load shared summary', 'error');
      })
      .finally(() => setIsLoading(false));
  }, [showToast]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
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

      setHistoryItems(prev => prev.filter(item => item.history_id !== historyId));
      setActiveHistoryIds(prev => {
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
      if (err.name !== 'AbortError') {
        showToast('Could not generate audio', 'error');
      }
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
            .meta-row { display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; }
            .meta-badge { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px 12px; font-size: 13px; }
            h3 { font-size: 16px; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-top: 22px; margin-bottom: 10px; }
            ul, ol { padding-inline-start: 20px; }
            li { margin-bottom: 8px; break-inside: avoid; }
            .vocab-box { background: #eff6ff; border: 1px solid #dbeafe; border-radius: 8px; padding: 14px 18px; margin-top: 24px; break-inside: avoid; }
            .vocab-term { font-weight: 700; color: #0f172a; display: block; }
            .vocab-def { color: #475569; font-size: 13px; }
            svg { display: none; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${language} Analysis</h1>
            <p>${summaryLength} • ${readingLevel}</p>
          </div>
          <div class="meta-row">
            <div class="meta-badge"><strong>Sentiment:</strong> ${currentSummary.sentiment || 'N/A'}</div>
            <div class="meta-badge"><strong>Tone:</strong> ${currentSummary.tone || 'N/A'}</div>
          </div>
          <div class="content">${summaryEl.querySelector('.prose')?.innerHTML || ''}</div>
          ${
            currentSummary.key_terms && currentSummary.key_terms.length > 0
              ? `
            <div class="vocab-box">
              <h3 style="margin-top: 0; border: none; color: #1e40af;">Key Vocabulary</h3>
              <ul style="list-style: none; padding: 0; margin: 0;">
                ${currentSummary.key_terms.map((item) => `
                  <li style="margin-bottom: 10px;">
                    <span class="vocab-term">${item.term}</span>
                    <span class="vocab-def">${item.definition}</span>
                  </li>
                `).join('')}
              </ul>
            </div>
          `
              : ''
          }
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
    setSummaries(prev => ({ ...prev, [inputMode]: null }));
    setFullTexts(prev => ({ ...prev, [inputMode]: '' }));
    setChatHistories(prev => ({ ...prev, [inputMode]: [] }));
    setChatInputs(prev => ({ ...prev, [inputMode]: '' }));
    setActiveHistoryIds(prev => ({ ...prev, [inputMode]: null }));
    setSourceMetas(prev => ({ ...prev, [inputMode]: null }));
    setIsCachedResult(false);
    setSharedViewMeta(null);
    sessionStorage.removeItem(ACTIVE_HISTORY_STORAGE_KEY);
    stopSpeech();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNewAnalysis = () => {
    setSharedViewMeta(null);
    if (window.location.search.includes('s=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    resetWorkspace();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLanguageChange = (e) => {
    const newLang = e.target.value;
    setLanguage(newLang);
    if (currentSummary && !currentSummary.isSample && !isLoading) {
      handleSummarize(newLang, summaryLength, readingLevel, lens);
    }
  };

  const handleLengthChange = (newLen) => {
    setSummaryLength(newLen);
    if (currentSummary && !currentSummary.isSample && !isLoading) {
      handleSummarize(language, newLen, readingLevel, lens);
    }
  };

  const handleLevelChange = (newLevel) => {
    setReadingLevel(newLevel);
    if (currentSummary && !currentSummary.isSample && !isLoading) {
      handleSummarize(language, summaryLength, newLevel, lens);
    }
  };

  const handleLensChange = (newLens) => {
    setLens(newLens);
    if (currentSummary?.isSample) {
      const matchingSample = SAMPLE_ANALYSES.find((s) => s.lens === newLens);
      if (matchingSample) {
        handleLoadSample(matchingSample);
      }
      return;
    }
    if (currentSummary && !isLoading) {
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

    setSummaries(prev => ({ ...prev, [inputMode]: null }));
    setChatHistories(prev => ({ ...prev, [inputMode]: [] }));
    setActiveHistoryIds(prev => ({ ...prev, [inputMode]: null }));
    setSourceMetas(prev => ({ ...prev, [inputMode]: null }));

    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);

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

      setSummaries(prev => ({ ...prev, [inputMode]: parsedData }));
      setFullTexts(prev => ({ ...prev, [inputMode]: data.full_text }));
      setChatHistories(prev => ({ ...prev, [inputMode]: data.chat_history || [] }));
      setActiveHistoryIds(prev => ({ ...prev, [inputMode]: data.history_id || null }));
      setSourceMetas(prev => ({ ...prev, [inputMode]: data.source_meta || null }));
      setIsCachedResult(Boolean(data.cached));

      if (data.history_id) {
        sessionStorage.setItem(ACTIVE_HISTORY_STORAGE_KEY, String(data.history_id));
      } else {
        sessionStorage.removeItem(ACTIVE_HISTORY_STORAGE_KEY);
      }

      showToast(data.cached ? 'Loaded instantly from cache!' : 'Intelligence Dashboard generated!');

      if (authToken) {
        fetchHistory(authToken);
      }
    } catch (error) {
      setSummaries(prev => ({
        ...prev,
        [inputMode]: { summary: 'Failed to parse structured AI response. Please try again.', sentiment: 'Error', tone: 'Error', key_terms: [] }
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

    setChatInputs(prev => ({ ...prev, [targetMode]: '' }));
    setChatHistories(prev => ({
      ...prev,
      [targetMode]: [...(prev[targetMode] || []), { role: 'user', content: userQuestion }]
    }));

    if (currentSummary?.isSample) {
      setChatHistories(prev => ({
        ...prev,
        [targetMode]: [
          ...(prev[targetMode] || []),
          {
            role: 'ai',
            content:
              'This is an offline sample preview—live Q&A is disabled on sample data [P1]. Click **Close Sample** above and run **Analyze & Summarize** on your own text, URL, PDF, YouTube video, or podcast to chat with the backend.',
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
        setChatHistories(prev => ({
          ...prev,
          [targetMode]: [...(prev[targetMode] || []), { role: 'ai', content: data.answer }]
        }));

        if (targetHistoryId) {
          setHistoryItems(prev =>
            prev.map(item =>
              item.history_id === targetHistoryId
                ? {
                    ...item,
                    chat_history: [
                      ...(item.chat_history || []),
                      { role: 'user', content: userQuestion },
                      { role: 'ai', content: data.answer },
                    ],
                  }
                : item
            )
          );
        }
      } else {
        setChatHistories(prev => ({
          ...prev,
          [targetMode]: [...(prev[targetMode] || []), { role: 'ai', content: `Error: ${data.detail || 'Could not fetch answer.'}` }]
        }));
      }
    } catch {
      setChatHistories(prev => ({
        ...prev,
        [targetMode]: [...(prev[targetMode] || []), { role: 'ai', content: 'Sorry, I encountered a network error while connecting to the AI.' }]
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
    { id: 'text', label: 'Paste Text', Icon: FileText, active: 'text-blue-600 dark:text-blue-400' },
    { id: 'url', label: 'Article URL', Icon: LinkIcon, active: 'text-blue-600 dark:text-blue-400' },
    { id: 'file', label: 'Upload File', Icon: Upload, active: 'text-blue-600 dark:text-blue-400' },
    { id: 'youtube', label: 'YouTube', Icon: Video, active: 'text-rose-600 dark:text-rose-400' },
    { id: 'podcast', label: 'Podcast', Icon: Mic, active: 'text-violet-600 dark:text-violet-400' },
    ...(hasExtensionTabs
      ? [{ id: 'tab', label: 'Current Tab', Icon: Monitor, active: 'text-blue-600 dark:text-blue-400' }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 sm:p-8 font-sans text-slate-800 dark:text-slate-100 pb-24 relative transition-colors duration-200">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80 overflow-hidden"
      >
        <div className="mx-auto -mt-24 h-72 w-[46rem] rounded-full bg-gradient-to-b from-blue-400/20 via-indigo-300/15 to-transparent dark:from-blue-500/20 dark:via-indigo-500/10 blur-3xl" />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-end gap-2 mb-8">
          {currentSummary && (
            <button
              onClick={handleNewAnalysis}
              className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-blue-700 dark:text-blue-300 bg-blue-50/90 dark:bg-blue-950/70 border border-blue-200/90 dark:border-blue-800/70 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-xl transition-colors mr-auto backdrop-blur-md"
            >
              <Plus className="w-4 h-4" />
              <span>New Analysis</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800/90 backdrop-blur-md shadow-xs shadow-slate-900/[0.03]">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {authToken ? (
              <>
                <span className="hidden md:inline-flex items-center text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 px-3 py-1.5 rounded-xl max-w-[220px] truncate">
                  {userEmail}
                </span>
                <button
                  onClick={() => setIsHistoryOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  <History className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>History</span>
                  {isHistoryLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" />
                  ) : historyItems.length > 0 ? (
                    <span className="text-[11px] bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300 border border-blue-200/70 dark:border-transparent font-semibold px-1.5 py-0.5 rounded-md">
                      {historyItems.length}
                    </span>
                  ) : null}
                </button>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 rounded-xl shadow-sm transition-all"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        <header className="mb-9 text-center space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-semibold tracking-wider uppercase leading-none bg-white/85 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-500/20 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="leading-none">Grounded Multi-Lens Studio</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.15] py-1 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-600 dark:from-blue-400 dark:via-indigo-400 dark:to-sky-300 bg-clip-text text-transparent">
            Article Intelligence
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            Multilingual summaries, sentiment &amp; bias audits, citations, and adaptive complexity.
          </p>
        </header>

        {!sharedViewMeta ? (
          <div className="rounded-3xl bg-white/95 dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 ring-1 ring-slate-900/[0.03] dark:ring-white/[0.05] shadow-xl shadow-slate-900/[0.05] dark:shadow-black/30 backdrop-blur-xl p-5 sm:p-6 mb-8 transition-colors">
            <div
              className={`grid grid-cols-2 sm:grid-cols-3 ${
                hasExtensionTabs ? 'md:grid-cols-6' : 'md:grid-cols-5'
              } gap-1.5 mb-6 p-1.5 rounded-2xl bg-slate-100/95 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800/90`}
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
                        ? `bg-white dark:bg-slate-800/95 ${active} shadow-xs ring-1 ring-slate-200/90 dark:ring-white/10 font-semibold`
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/70 dark:hover:bg-slate-900/60'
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
                <div className="w-full h-40 border-2 border-dashed border-blue-200 dark:border-blue-800/70 rounded-2xl flex flex-col items-center justify-center bg-blue-50/50 dark:bg-blue-950/30">
                  <Monitor className="w-8 h-8 text-blue-500 mb-3" />
                  <p className="text-slate-700 dark:text-slate-200 font-medium">Ready to analyze the current browser tab</p>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Click Analyze to extract text directly from this page.</p>
                </div>
              )}

              {inputMode === 'text' && (
                <div className="group relative overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 transition-all focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-slate-950/90 focus-within:ring-2 focus-within:ring-blue-500/40">
                  <textarea
                    className="block w-full h-44 p-4 pr-12 rounded-t-2xl bg-transparent text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none resize-none text-sm sm:text-base leading-relaxed"
                    placeholder="Paste an article, research draft, transcript, or policy excerpt..."
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.repeat) return;
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        if (!isSubmitDisabled) {
                          handleSummarize();
                        }
                      }
                    }}
                  />
                  {textInput && (
                    <button
                      type="button"
                      onClick={() => setTextInput('')}
                      className="absolute top-3 right-3 p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors"
                      title="Clear text"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <div className="flex items-center justify-between px-4 py-2.5 border-t border-slate-200/80 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-500 bg-slate-100/50 dark:bg-slate-950/60">
                    <span>
                      {textWordCount > 0
                        ? `${textWordCount.toLocaleString()} words • ~${textReadMinutes} min read`
                        : 'Supports long-form passages with [P#] citation grounding'}
                    </span>
                    <span className="hidden sm:inline">Ctrl/⌘ + Enter to analyze</span>
                  </div>
                </div>
              )}

              {inputMode === 'url' && (
                <div className="relative">
                  <input
                    type="url"
                    className="w-full p-4 pr-12 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-950/80 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    placeholder="https://example.com/article"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                  />
                  {urlInput && (
                    <button onClick={() => setUrlInput('')} className="absolute top-1/2 -translate-y-1/2 right-3 p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors" title="Clear URL">
                      <X className="w-5 h-5" />
                    </button>
                  )}
                </div>
              )}

              {inputMode === 'youtube' && (
                <div className="space-y-2">
                  <div className="relative">
                    <input
                      type="url"
                      className="w-full p-4 pr-12 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent bg-white dark:bg-slate-950/80 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      placeholder="https://www.youtube.com/watch?v=..."
                      value={youtubeInput}
                      onChange={(e) => setYoutubeInput(e.target.value)}
                    />
                    {youtubeInput && (
                      <button onClick={() => setYoutubeInput('')} className="absolute top-1/2 -translate-y-1/2 right-3 p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors" title="Clear YouTube URL">
                        <X className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Extracts timestamped video captions. If YouTube blocks cloud access on Render, use the Chrome Extension’s <strong>Current Tab</strong> button on the video page.
                  </p>
                </div>
              )}

              {inputMode === 'podcast' && (
                <div className="space-y-2">
                  <div className="relative">
                    <input
                      type="url"
                      className="w-full p-4 pr-12 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent bg-white dark:bg-slate-950/80 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      placeholder="Direct audio URL (.mp3, .m4a, .wav) or Podcast RSS feed XML URL"
                      value={podcastInput}
                      onChange={(e) => setPodcastInput(e.target.value)}
                    />
                    {podcastInput && (
                      <button onClick={() => setPodcastInput('')} className="absolute top-1/2 -translate-y-1/2 right-3 p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors" title="Clear Podcast URL">
                        <X className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Transcribed with Groq Whisper (whisper-large-v3-turbo) with segment timestamps. You can also upload local .mp3/.m4a/.wav files in the Upload File tab.
                  </p>
                </div>
              )}

              {inputMode === 'file' && (
                <div onClick={() => !selectedFile && fileInputRef.current?.click()} className={`w-full h-40 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950/60 transition-colors group ${!selectedFile ? 'cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-900 hover:border-blue-400' : ''}`}>
                  {selectedFile ? (
                    <div className="flex flex-col items-center">
                      <div className="flex items-center p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm rounded-xl mb-2">
                        <FileText className="w-5 h-5 text-blue-500 mr-2" />
                        <span className="text-slate-700 dark:text-slate-200 font-medium mr-3">{selectedFile.name}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFile(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors"
                          title="Remove file"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Ready to analyze</p>
                    </div>
                  ) : (
                    <>
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-full shadow-sm mb-3 group-hover:scale-110 transition-transform">
                        <Upload className="w-6 h-6 text-blue-500" />
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 font-medium">Click to select a file</p>
                    </>
                  )}
                  <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".txt,.pdf,.docx,.doc,.mp3,.m4a,.wav,.ogg,.webm,.flac" />
                </div>
              )}
            </div>

            <div className="mb-6">
              <label className="block text-sm font-semibold mb-2.5 text-slate-700 dark:text-slate-200">
                Analysis Lens
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {LENS_OPTIONS.map((opt) => {
                  const LensIcon = opt.Icon;
                  const isSelected = lens === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleLensChange(opt.id)}
                      className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-500 ring-1 ring-blue-400/70 text-blue-900 dark:text-blue-100 shadow-2xs'
                          : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <LensIcon className={`w-4 h-4 mt-0.5 shrink-0 ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}`} />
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
                <label className="block text-sm font-semibold mb-2 flex items-center text-slate-700 dark:text-slate-200"><Globe className="w-4 h-4 mr-2 text-blue-600 dark:text-blue-400" /> Language</label>
                <select value={language} onChange={handleLanguageChange} className="w-full p-3 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-950/80 text-slate-800 dark:text-slate-100 cursor-pointer">
                  {languages.map(lang => <option key={lang} value={lang}>{lang}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2 text-slate-700 dark:text-slate-200">Length</label>
                <div className="flex space-x-2">
                  {lengths.map(len => <button key={len} type="button" onClick={() => handleLengthChange(len)} className={`flex-1 py-3 text-sm rounded-xl border font-medium transition-colors ${summaryLength === len ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300 shadow-sm' : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'}`}>{len}</button>)}
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2 flex items-center text-slate-700 dark:text-slate-200"><Brain className="w-4 h-4 mr-2 text-blue-600 dark:text-blue-400" /> Reading Level</label>
                <select value={readingLevel} onChange={(e) => handleLevelChange(e.target.value)} className="w-full p-3 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-950/80 text-slate-800 dark:text-slate-100 cursor-pointer">
                  {readingLevels.map(level => <option key={level} value={level}>{level}</option>)}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleSummarize()}
              disabled={isSubmitDisabled}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center transition-all shadow-sm hover:shadow disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  <span>{activeLoadingLabel}</span>
                </>
              ) : (
                <>
                  <span>Analyze &amp; Summarize</span>
                  <ArrowRight className="w-5 h-5 ml-2" />
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="bg-blue-50/80 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 rounded-2xl p-4 sm:p-5 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/70 px-2 py-0.5 rounded-md mb-1">
                Shared Analysis
              </span>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                {sharedViewMeta.source_label || 'Shared Intelligence Report'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleNewAnalysis}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Analyze Your Own Content
            </button>
          </div>
        )}

        <div ref={resultsRef} className="scroll-mt-8">
          {!currentSummary && !isLoading && !isRestoringSession && (
            <div className="mt-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/70 p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-6 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    Interactive Studio Preview
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100">
                    Explore a Live Sample Analysis — Zero Wait
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Click any example below to test clickable <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs">[P#]</code> citations, Fact/Bias audits, Mind Maps, and Lenses before analyzing your own content.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                {SAMPLE_ANALYSES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(sample)}
                    className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-blue-400 dark:hover:border-blue-500/70 hover:bg-white dark:hover:bg-slate-900 p-4 transition-all flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/70 mb-2.5">
                        {sample.badge}
                      </span>
                      <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug">
                        {sample.title}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                        {sample.subtitle}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between text-xs font-medium text-blue-600 dark:text-blue-400">
                      <span>Launch interactive preview</span>
                      <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span><strong className="text-slate-700 dark:text-slate-200">[P#] Citation Grounding</strong> with verbatim quote checks</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                  <span><strong className="text-slate-700 dark:text-slate-200">6 Analysis Lenses</strong> + Fact/Bias Radar &amp; Mind Map</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500 shrink-0" />
                  <span><strong className="text-slate-700 dark:text-slate-200">21 Languages</strong>, PDF/YouTube/Podcasts &amp; Neural TTS</span>
                </div>
              </div>
            </div>
          )}

          {(isLoading || isRestoringSession) && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-8 animate-pulse mt-8">
              <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-6"></div>
              <div className="space-y-4">
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full"></div>
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-5/6"></div>
              </div>
            </div>
          )}

          {currentSummary?.isSample && !isLoading && (
            <div className="mt-8 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/80 dark:bg-blue-950/40 px-4 py-2.5 text-xs text-blue-800 dark:text-blue-200">
              <span>
                <strong>Interactive Sample Preview:</strong> Click any <code className="px-1 py-0.5 rounded bg-blue-100 dark:bg-blue-900/70">[P#]</code> badge to inspect the source passage, or submit your own content above.
              </span>
              <button
                type="button"
                onClick={handleDismiss}
                className="font-semibold underline hover:no-underline shrink-0 cursor-pointer"
              >
                Close Sample
              </button>
            </div>
          )}

          {currentSummary && !isLoading && (
            <div className={`bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-8 relative overflow-hidden ${currentSummary.isSample ? '' : 'mt-8'}`}>
              {isViewingOlderHistory && (
                <div className="mb-4 -mt-2 px-4 py-2.5 bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-800/80 rounded-xl flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-blue-800 dark:text-blue-200 font-medium">
                    Viewing an older saved analysis from your history
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSelectHistoryItem(latestHistoryItem)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-blue-700 dark:text-blue-200 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-700 hover:bg-blue-100 rounded-lg transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back to Latest
                    </button>
                    <button
                      onClick={handleNewAnalysis}
                      className="inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New
                    </button>
                  </div>
                </div>
              )}

              <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm flex flex-col sm:flex-row justify-between items-start sm:items-center pt-2 pb-4 mb-6 border-b border-slate-100 dark:border-slate-800 gap-4">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">{language} Analysis</h2>
                    {currentSummary.isSample ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-full">
                        Sample
                      </span>
                    ) : isCachedResult && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                        <Zap className="w-3 h-3" /> Cached
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">{summaryLength} • {readingLevel} • {LENS_LABEL_MAP[currentSummary.lens || lens] || 'Quick Brief'}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleSpeak}
                    className={`flex items-center space-x-1.5 px-3.5 py-2 text-sm font-medium rounded-xl transition-colors ${
                      isGeneratingAudio
                        ? 'bg-blue-50 text-blue-700'
                        : isSpeaking
                        ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                        : 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-700'
                    }`}
                  >
                    {isGeneratingAudio ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /><span>Generating...</span></>
                    ) : isSpeaking ? (
                      <><Square className="w-4 h-4" /><span>Stop</span></>
                    ) : (
                      <><Volume2 className="w-4 h-4" /><span>Listen</span></>
                    )}
                  </button>
                  <button onClick={handleDownloadTxt} className="flex items-center space-x-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors">
                    <FileText className="w-4 h-4 text-slate-500" /> <span className="hidden sm:inline">TXT</span>
                  </button>
                  <button onClick={handleDownloadPdf} className="flex items-center space-x-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors">
                    <FileDown className="w-4 h-4 text-slate-500" /> <span className="hidden sm:inline">PDF</span>
                  </button>
                  <button onClick={handleCopy} className="flex items-center space-x-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors">
                    {copied ? <><Check className="w-4 h-4 text-emerald-600" /><span className="text-emerald-600 font-semibold">Copied</span></> : <><Copy className="w-4 h-4 text-slate-500" /><span>Copy</span></>}
                  </button>
                  <button onClick={() => setIsShareModalOpen(true)} className="flex items-center space-x-1.5 px-3 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors" title="Share link, PNG card, or webhook">
                    <Share2 className="w-4 h-4" /> <span>Share</span>
                  </button>
                  <button onClick={handleDismiss} className="flex items-center space-x-1.5 px-3.5 py-2 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-colors ml-2" title="Dismiss Results">
                    <Trash2 className="w-4 h-4" /> <span className="hidden sm:inline">Clear</span>
                  </button>
                </div>
              </div>

              {currentSourceMeta?.chapters?.length > 0 && (
                <div className="mb-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      {currentSourceMeta.media_type === 'youtube' ? (
                        <><Video className="w-4 h-4 text-red-600" /> YouTube Timestamped Chapters</>
                      ) : (
                        <><Mic className="w-4 h-4 text-purple-600" /> Podcast Timestamped Chapters</>
                      )}
                    </span>
                    {currentSourceMeta.media_type === 'youtube' && currentSourceMeta.video_id && (
                      <a
                        href={`https://www.youtube.com/watch?v=${currentSourceMeta.video_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-red-600 hover:underline"
                      >
                        Open Video on YouTube ↗
                      </a>
                    )}
                  </div>

                  {currentSourceMeta.media_type === 'podcast' && currentSourceMeta.audio_url && (
                    <audio
                      ref={podcastAudioRef}
                      controls
                      src={currentSourceMeta.audio_url}
                      className="w-full h-10"
                    />
                  )}

                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {currentSourceMeta.chapters.map((chap) =>
                      currentSourceMeta.media_type === 'youtube' && currentSourceMeta.video_id ? (
                        <a
                          key={chap.paragraph_id}
                          href={`https://www.youtube.com/watch?v=${currentSourceMeta.video_id}&t=${chap.start_sec}s`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-red-200 text-red-700 hover:bg-red-600 hover:text-white transition-colors shrink-0"
                          title={chap.preview}
                        >
                          <Play className="w-3 h-3" />
                          <span>{chap.label}</span>
                          <span className="opacity-70">P{chap.paragraph_id}</span>
                        </a>
                      ) : (
                        <button
                          key={chap.paragraph_id}
                          type="button"
                          onClick={() => {
                            if (podcastAudioRef.current) {
                              podcastAudioRef.current.currentTime = chap.start_sec;
                              podcastAudioRef.current.play().catch(() => {});
                            }
                            openCitation(chap.paragraph_id);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-purple-200 text-purple-700 hover:bg-purple-600 hover:text-white transition-colors shrink-0"
                          title={chap.preview}
                        >
                          <Play className="w-3 h-3" />
                          <span>{chap.label}</span>
                          <span className="opacity-70">P{chap.paragraph_id}</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

              <div id="summary-content" className="dark:bg-slate-900 dark:text-slate-100 rounded-xl">
                <MetricsStrip
                  metrics={currentSummary.metrics}
                  semanticComplexity={currentSummary.semantic_complexity}
                  citations={currentSummary.citations}
                />
                <div className="mb-8 pb-8 border-b border-slate-100 dark:border-slate-800 [&>div]:!bg-slate-950/60 [&>div]:!border-slate-800">
                  <LensDashboard
                    lens={currentSummary.lens || lens}
                    lensData={currentSummary.lens_data}
                    onSelectCitation={(pid, quote) => openCitation(pid, quote)}
                    onCopySuccess={(msg) => showToast(msg)}
                  />
                </div>
                <div className="flex flex-wrap gap-4 mb-8">
                  <div className="flex items-center px-4 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg">
                    <Activity className="w-4 h-4 text-blue-500 mr-2" />
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300 mr-2">Sentiment:</span>
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{currentSummary.sentiment}</span>
                  </div>
                  <div className="flex items-center px-4 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg">
                    <BookOpen className="w-4 h-4 text-purple-500 mr-2" />
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300 mr-2">Tone:</span>
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{currentSummary.tone}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="md:col-span-2 prose prose-slate dark:prose-invert max-w-none text-slate-700 dark:text-slate-200 leading-relaxed text-lg">
                    <div className="mb-4 border-b border-slate-200 dark:border-slate-800 pb-2">
                      <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 m-0">Article Summary</h3>
                      {summaryHeading && (
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 mb-0">
                          {summaryHeading}
                        </p>
                      )}
                    </div>
                    <ReactMarkdown components={markdownComponents}>
                      {linkifyCitations(cleanSummaryBody)}
                    </ReactMarkdown>
                  </div>

                  <div className="md:col-span-1">
                    <div className="bg-blue-50/50 dark:bg-slate-950/60 border border-blue-100 dark:border-slate-800 rounded-xl p-5">
                      <h3 className="text-sm font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider mb-4 flex items-center">
                        <Brain className="w-4 h-4 mr-2" /> Key Vocabulary
                      </h3>
                      <ul className="space-y-4">
                        {currentSummary.key_terms && currentSummary.key_terms.map((item, index) => (
                          <li key={index} className="text-sm">
                            <span className="font-bold text-slate-800 dark:text-slate-100 block mb-0.5">{item.term}</span>
                            <span className="text-slate-600 dark:text-slate-300">{item.definition}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                {currentSummary.citations && currentSummary.citations.length > 0 && (
                  <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center">
                        <ShieldCheck className="w-4 h-4 mr-2 text-emerald-600" />
                        Grounded Source Citations
                      </h3>
                      <button
                        type="button"
                        onClick={() => openCitation(1)}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700"
                      >
                        Browse All Passages ({currentParagraphs.length})
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {currentSummary.citations.map((cit, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => openCitation(cit.paragraph_id, cit.anchor_quote)}
                          className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 hover:bg-blue-50/40 dark:hover:bg-slate-800/70 transition-all"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                              P{cit.paragraph_id}
                            </span>
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                cit.verified
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {cit.verified ? 'Verified Quote' : 'Paraphrased'}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-100 mb-1">{cit.claim}</p>
                          {cit.anchor_quote && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 italic line-clamp-2">
                              “{cit.anchor_quote}”
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <AuditPanel
                  audit={currentSummary.audit}
                  onSelectCitation={(pid) => openCitation(pid)}
                />

                <EntitiesPanel
                  entities={currentSummary.entities}
                  onSelectCitation={(pid) => openCitation(pid)}
                />

                <ArgumentMindMap
                  argumentMap={currentSummary.argument_map}
                  onSelectCitation={(pid) => openCitation(pid)}
                  onCopySuccess={(msg) => showToast(msg)}
                />
              </div>

              {!sharedViewMeta && (
                <div className="mt-12 border-t border-slate-100 dark:border-slate-800 pt-8">
                  <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center">
                    <MessageSquare className="w-5 h-5 mr-2 text-blue-600 dark:text-blue-400" /> Chat with this Article
                  </h3>

                  <div className="bg-slate-50 dark:bg-slate-950/60 rounded-xl p-4 mb-4 max-h-80 overflow-y-auto space-y-4">
                    {currentChatHistory.length === 0 ? (
                      <p className="text-slate-500 dark:text-slate-400 text-sm text-center py-4">Ask a specific question about the text. The AI will find the answer for you.</p>
                    ) : (
                      currentChatHistory.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-bl-none shadow-sm'}`}>
                            <div className={`prose prose-sm dark:prose-invert max-w-none ${msg.role === 'user' ? 'prose-invert' : ''}`}>
                              <ReactMarkdown components={markdownComponents}>
                                {linkifyCitations(String(msg.content || ''))}
                              </ReactMarkdown>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                    {isChatting && (
                      <div className="flex justify-start">
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 rounded-2xl rounded-bl-none px-4 py-3 text-sm shadow-sm flex items-center space-x-2">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Searching article...</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <form onSubmit={handleChatSubmit} className="flex gap-2">
                    <input
                      type="text"
                      value={currentChatInput}
                      onChange={(e) => setChatInputs(prev => ({ ...prev, [inputMode]: e.target.value }))}
                      placeholder={currentSummary?.isSample ? 'Sample preview — run a real analysis to chat...' : 'Ask a question...'}
                      className="flex-1 p-3 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-950/80 text-slate-800 dark:text-slate-100"
                      disabled={isChatting}
                    />
                    <button
                      type="submit"
                      disabled={!currentChatInput.trim() || isChatting}
                      className="bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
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
        <div className="fixed bottom-6 right-6 z-50 flex items-center bg-slate-800 text-white px-5 py-3.5 rounded-xl shadow-xl animate-bounce-in">
          {toast.type === 'error' ? <XCircle className="w-5 h-5 mr-3 text-red-400" /> : <CheckCircle2 className="w-5 h-5 mr-3 text-emerald-400" />}
          <span className="font-medium text-sm">{toast.message}</span>
        </div>
      )}
    </div>
  );
}