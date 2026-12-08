import { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  FileText, Link as LinkIcon, Upload, Globe, ArrowRight, ArrowLeft, Plus, Copy, Check, Loader2,
  Volume2, Square, FileDown, Sparkles, CheckCircle2, XCircle, Brain, Activity, BookOpen,
  MessageSquare, Send, Trash2, X, Monitor, LogIn, LogOut, History, Zap
} from 'lucide-react';
import AuthModal from './components/AuthModal';
import HistorySidebar from './components/HistorySidebar';

const API_BASE = import.meta.env.DEV
  ? 'http://127.0.0.1:8000'
  : 'https://article-intelligence-api.onrender.com';

const ACTIVE_HISTORY_STORAGE_KEY = 'ai_active_history_id';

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

  // Input fields
  const [textInput, setTextInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);

  // Object-based states to save results independently for each tab
  const [summaries, setSummaries] = useState({ text: null, url: null, file: null, tab: null });
  const [fullTexts, setFullTexts] = useState({ text: '', url: '', file: '', tab: '' });
  const [chatHistories, setChatHistories] = useState({ text: [], url: [], file: [], tab: [] });
  const [chatInputs, setChatInputs] = useState({ text: '', url: '', file: '', tab: '' });
  const [activeHistoryIds, setActiveHistoryIds] = useState({ text: null, url: null, file: null, tab: null });
  const [isCachedResult, setIsCachedResult] = useState(false);

  // Helper variables for the currently active tab
  const currentSummary = summaries[inputMode];
  const currentFullText = fullTexts[inputMode];
  const currentChatHistory = chatHistories[inputMode] || [];
  const currentChatInput = chatInputs[inputMode] || '';
  const currentHistoryId = activeHistoryIds[inputMode];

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

  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isChatting, setIsChatting] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const fileInputRef = useRef(null);
  const resultsRef = useRef(null);
  const audioRef = useRef(null);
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

  const resetWorkspace = useCallback(() => {
    stopSpeech();
    setTextInput('');
    setUrlInput('');
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setSummaries({ text: null, url: null, file: null, tab: null });
    setFullTexts({ text: '', url: '', file: '', tab: '' });
    setChatHistories({ text: [], url: [], file: [], tab: [] });
    setChatInputs({ text: '', url: '', file: '', tab: '' });
    setActiveHistoryIds({ text: null, url: null, file: null, tab: null });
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
    const targetTab = ['text', 'url', 'file'].includes(item.source_type) ? item.source_type : 'text';
    setInputMode(targetTab);
    setLanguage(item.language);
    setSummaryLength(item.length);
    setReadingLevel(item.reading_level);

    if (targetTab === 'url') setUrlInput(item.source_label || '');
    if (targetTab === 'text') setTextInput(item.full_text || '');

    setSummaries(prev => ({ ...prev, [targetTab]: item.summary_data }));
    setFullTexts(prev => ({ ...prev, [targetTab]: item.full_text || '' }));
    setChatHistories(prev => ({ ...prev, [targetTab]: item.chat_history || [] }));
    setActiveHistoryIds(prev => ({ ...prev, [targetTab]: item.history_id }));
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

      // Restore last open summary + chat once after a page refresh (F5)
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

  // Load history automatically when signed in
  useEffect(() => {
    if (authToken) {
      fetchHistory(authToken);
    }
  }, [authToken, fetchHistory]);

  // Save preferences to LocalStorage whenever they change
  useEffect(() => {
    localStorage.setItem('ai_pref_lang', language);
    localStorage.setItem('ai_pref_len', summaryLength);
    localStorage.setItem('ai_pref_level', readingLevel);
  }, [language, summaryLength, readingLevel]);

  // Check if opened via Right-Click Context Menu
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
    if (!currentSummary?.summary) return;
    try {
      await navigator.clipboard.writeText(currentSummary.summary);
      setCopied(true);
      showToast('Summary copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Failed to copy text', 'error');
    }
  };

  const handleSpeak = async () => {
    if (!currentSummary?.summary) return;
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
        body: JSON.stringify({ text: currentSummary.summary, language }),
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
    const file = new Blob([currentSummary.summary], { type: 'text/plain;charset=utf-8' });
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
    setIsCachedResult(false);
    sessionStorage.removeItem(ACTIVE_HISTORY_STORAGE_KEY);
    stopSpeech();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNewAnalysis = () => {
    resetWorkspace();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLanguageChange = (e) => {
    const newLang = e.target.value;
    setLanguage(newLang);
    if (currentSummary && !isLoading) handleSummarize(newLang, summaryLength, readingLevel);
  };

  const handleLengthChange = (newLen) => {
    setSummaryLength(newLen);
    if (currentSummary && !isLoading) handleSummarize(language, newLen, readingLevel);
  };

  const handleLevelChange = (newLevel) => {
    setReadingLevel(newLevel);
    if (currentSummary && !isLoading) handleSummarize(language, summaryLength, newLevel);
  };

  const handleSummarize = async (targetLanguage = language, targetLength = summaryLength, targetLevel = readingLevel) => {
    if (inputMode === 'text' && !textInput.trim()) return;
    if (inputMode === 'url' && !urlInput.trim()) return;
    if (inputMode === 'file' && !selectedFile) return;

    stopSpeech();
    setIsLoading(true);
    setCopied(false);
    setIsCachedResult(false);

    setSummaries(prev => ({ ...prev, [inputMode]: null }));
    setChatHistories(prev => ({ ...prev, [inputMode]: [] }));
    setActiveHistoryIds(prev => ({ ...prev, [inputMode]: null }));

    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);

    const authHeaders = authToken ? { Authorization: `Bearer ${authToken}` } : {};

    try {
      let response;
      if (inputMode === 'tab') {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
        const extraction = await new Promise((resolve) => {
          chrome.tabs.sendMessage(tab.id, { action: 'EXTRACT_TEXT' }, resolve);
        });

        if (!extraction || !extraction.text) throw new Error('Could not read text from this page.');

        response = await fetch(`${API_BASE}/api/summarize/text`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ content: extraction.text, target_language: targetLanguage, length_format: targetLength, reading_level: targetLevel }),
        });
      } else if (inputMode === 'text') {
        response = await fetch(`${API_BASE}/api/summarize/text`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ content: textInput, target_language: targetLanguage, length_format: targetLength, reading_level: targetLevel }),
        });
      } else if (inputMode === 'url') {
        response = await fetch(`${API_BASE}/api/summarize/url`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ url: urlInput, target_language: targetLanguage, length_format: targetLength, reading_level: targetLevel }),
        });
      } else if (inputMode === 'file') {
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('target_language', targetLanguage);
        formData.append('length_format', targetLength);
        formData.append('reading_level', targetLevel);
        response = await fetch(`${API_BASE}/api/summarize/file`, {
          method: 'POST',
          headers: authHeaders,
          body: formData,
        });
      }

      if (!response.ok) throw new Error('Failed to generate summary from backend');

      const data = await response.json();
      const cleanJsonStr = data.summary.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsedData = JSON.parse(cleanJsonStr);

      setSummaries(prev => ({ ...prev, [inputMode]: parsedData }));
      setFullTexts(prev => ({ ...prev, [inputMode]: data.full_text }));
      setChatHistories(prev => ({ ...prev, [inputMode]: data.chat_history || [] }));
      setActiveHistoryIds(prev => ({ ...prev, [inputMode]: data.history_id || null }));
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
    } catch {
      setSummaries(prev => ({
        ...prev,
        [inputMode]: { summary: 'Failed to parse structured AI response. Please try again.', sentiment: 'Error', tone: 'Error', key_terms: [] }
      }));
      showToast('Analysis encountered an issue', 'error');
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

  const isSubmitDisabled = isLoading ||
    (inputMode === 'text' && !textInput.trim()) ||
    (inputMode === 'url' && !urlInput.trim()) ||
    (inputMode === 'file' && !selectedFile) ||
    (inputMode === 'tab' && !window.chrome);

  return (
    <div className="min-h-screen bg-slate-50 p-6 sm:p-8 font-sans text-slate-800 pb-24 relative">
      <div className="max-w-4xl mx-auto">
        {/* Top Auth & History Bar */}
        <div className="flex flex-wrap items-center justify-end gap-2 mb-6">
          {currentSummary && (
            <button
              onClick={handleNewAnalysis}
              className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-xl transition-colors mr-auto"
            >
              <Plus className="w-4 h-4" />
              <span>New Analysis</span>
            </button>
          )}

          {authToken ? (
            <>
              <span className="hidden sm:inline-block text-xs font-medium text-slate-500 bg-white border border-slate-200 px-3 py-2 rounded-xl">
                {userEmail}
              </span>
              <button
                onClick={() => setIsHistoryOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-600 rounded-xl shadow-xs transition-colors"
              >
                <History className="w-4 h-4" />
                <span>History</span>
                {isHistoryLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                ) : historyItems.length > 0 ? (
                  <span className="text-xs bg-blue-50 text-blue-700 font-semibold px-1.5 py-0.5 rounded-md">
                    {historyItems.length}
                  </span>
                ) : null}
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-red-600 bg-white border border-slate-200 hover:bg-red-50 hover:border-red-200 rounded-xl shadow-xs transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          )}
        </div>

        <header className="mb-10 text-center">
          <h1 className="text-4xl font-bold text-blue-600 mb-2 tracking-tight">Article Intelligence</h1>
          <p className="text-slate-500">Multilingual summaries, sentiment analysis, and adaptive complexity.</p>
        </header>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-8">
          <div className="flex space-x-2 mb-6 bg-slate-100 p-1 rounded-xl flex-wrap gap-y-2">
            <button onClick={() => setInputMode('text')} className={`flex-1 min-w-[120px] py-2.5 rounded-lg font-medium flex items-center justify-center transition-all ${inputMode === 'text' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'}`}><FileText className="w-4 h-4 mr-2" /> Paste Text</button>
            <button onClick={() => setInputMode('url')} className={`flex-1 min-w-[120px] py-2.5 rounded-lg font-medium flex items-center justify-center transition-all ${inputMode === 'url' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'}`}><LinkIcon className="w-4 h-4 mr-2" /> Article URL</button>
            <button onClick={() => setInputMode('file')} className={`flex-1 min-w-[120px] py-2.5 rounded-lg font-medium flex items-center justify-center transition-all ${inputMode === 'file' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'}`}><Upload className="w-4 h-4 mr-2" /> Upload File</button>
            {window.chrome && window.chrome.tabs && (
              <button onClick={() => setInputMode('tab')} className={`flex-1 min-w-[120px] py-2.5 rounded-lg font-medium flex items-center justify-center transition-all ${inputMode === 'tab' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'}`}><Monitor className="w-4 h-4 mr-2" /> Current Tab</button>
            )}
          </div>

          <div className="mb-6">
            {inputMode === 'tab' && (
              <div className="w-full h-40 border-2 border-dashed border-blue-200 rounded-xl flex flex-col items-center justify-center bg-blue-50/50">
                <Monitor className="w-8 h-8 text-blue-500 mb-3" />
                <p className="text-slate-700 font-medium">Ready to analyze the current browser tab</p>
                <p className="text-slate-500 text-sm mt-1">Click Analyze to extract text directly from this page.</p>
              </div>
            )}

            {inputMode === 'text' && (
              <div className="relative">
                <textarea
                  className="w-full h-40 p-4 pr-12 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  placeholder="Paste your article text here..."
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                />
                {textInput && (
                  <button onClick={() => setTextInput('')} className="absolute top-3 right-3 p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Clear text">
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            )}

            {inputMode === 'url' && (
              <div className="relative">
                <input
                  type="url"
                  className="w-full p-4 pr-12 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="https://example.com/article"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                />
                {urlInput && (
                  <button onClick={() => setUrlInput('')} className="absolute top-1/2 -translate-y-1/2 right-3 p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Clear URL">
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            )}

            {inputMode === 'file' && (
              <div onClick={() => !selectedFile && fileInputRef.current?.click()} className={`w-full h-40 border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center bg-slate-50 transition-colors group ${!selectedFile ? 'cursor-pointer hover:bg-slate-100 hover:border-blue-400' : ''}`}>
                {selectedFile ? (
                  <div className="flex flex-col items-center">
                    <div className="flex items-center p-3 bg-white border border-slate-200 shadow-sm rounded-xl mb-2">
                      <FileText className="w-5 h-5 text-blue-500 mr-2" />
                      <span className="text-slate-700 font-medium mr-3">{selectedFile.name}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Remove file"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-sm text-slate-500">Ready to analyze</p>
                  </div>
                ) : (
                  <>
                    <div className="p-3 bg-white rounded-full shadow-sm mb-3 group-hover:scale-110 transition-transform">
                      <Upload className="w-6 h-6 text-blue-500" />
                    </div>
                    <p className="text-slate-600 font-medium">Click to select a file</p>
                  </>
                )}
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".txt,.pdf,.docx,.doc" />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 pb-6 border-b border-slate-100">
            <div>
              <label className="block text-sm font-semibold mb-2 flex items-center text-slate-700"><Globe className="w-4 h-4 mr-2 text-blue-600" /> Language</label>
              <select value={language} onChange={handleLanguageChange} className="w-full p-3 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                {languages.map(lang => <option key={lang} value={lang}>{lang}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2 text-slate-700">Length</label>
              <div className="flex space-x-2">
                {lengths.map(len => <button key={len} onClick={() => handleLengthChange(len)} className={`flex-1 py-3 text-sm rounded-xl border font-medium transition-colors ${summaryLength === len ? 'bg-blue-50 border-blue-200 text-blue-700 shadow-sm' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{len}</button>)}
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2 flex items-center text-slate-700"><Brain className="w-4 h-4 mr-2 text-blue-600" /> Reading Level</label>
              <select value={readingLevel} onChange={(e) => handleLevelChange(e.target.value)} className="w-full p-3 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer">
                {readingLevels.map(level => <option key={level} value={level}>{level}</option>)}
              </select>
            </div>
          </div>

          <button onClick={() => handleSummarize()} disabled={isSubmitDisabled} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center transition-all shadow-sm hover:shadow disabled:opacity-50 disabled:cursor-not-allowed">
            {isLoading ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Analyzing Document...</> : <>Analyze & Summarize <ArrowRight className="w-5 h-5 ml-2" /></>}
          </button>
        </div>

        <div ref={resultsRef} className="scroll-mt-8">
          {!currentSummary && !isLoading && !isRestoringSession && (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-white mt-8">
              <div className="bg-blue-50 p-4 rounded-full mb-4"><Sparkles className="w-8 h-8 text-blue-600" /></div>
              <h3 className="text-xl font-bold text-slate-700 mb-2">Ready to Analyze</h3>
              <p className="text-slate-500 max-w-md">Submit text above to instantly generate a tailored summary, vocabulary list, and tone analysis.</p>
            </div>
          )}

          {(isLoading || isRestoringSession) && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 animate-pulse mt-8">
              <div className="h-6 bg-slate-200 rounded w-1/3 mb-6"></div>
              <div className="space-y-4">
                <div className="h-4 bg-slate-200 rounded w-full"></div>
                <div className="h-4 bg-slate-200 rounded w-5/6"></div>
              </div>
            </div>
          )}

          {currentSummary && !isLoading && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 mt-8 relative overflow-hidden">
              {isViewingOlderHistory && (
                <div className="mb-4 -mt-2 px-4 py-2.5 bg-blue-50 border border-blue-100 rounded-xl flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-blue-800 font-medium">
                    Viewing an older saved analysis from your history
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSelectHistoryItem(latestHistoryItem)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-blue-700 bg-white border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back to Latest
                    </button>
                    <button
                      onClick={handleNewAnalysis}
                      className="inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New
                    </button>
                  </div>
                </div>
              )}

              <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm flex flex-col sm:flex-row justify-between items-start sm:items-center pt-2 pb-4 mb-6 border-b border-slate-100 gap-4">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold text-slate-800">{language} Analysis</h2>
                    {isCachedResult && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        <Zap className="w-3 h-3" /> Cached
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-500 font-medium mt-1">{summaryLength} • {readingLevel}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleSpeak}
                    className={`flex items-center space-x-1.5 px-3.5 py-2 text-sm font-medium rounded-xl transition-colors ${
                      isGeneratingAudio
                        ? 'bg-blue-50 text-blue-700'
                        : isSpeaking
                        ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                        : 'text-slate-700 bg-slate-100 hover:bg-blue-50 hover:text-blue-700'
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
                  <button onClick={handleDownloadTxt} className="flex items-center space-x-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">
                    <FileText className="w-4 h-4 text-slate-500" /> <span className="hidden sm:inline">TXT</span>
                  </button>
                  <button onClick={handleDownloadPdf} className="flex items-center space-x-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">
                    <FileDown className="w-4 h-4 text-slate-500" /> <span className="hidden sm:inline">PDF</span>
                  </button>
                  <button onClick={handleCopy} className="flex items-center space-x-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">
                    {copied ? <><Check className="w-4 h-4 text-emerald-600" /><span className="text-emerald-600 font-semibold">Copied</span></> : <><Copy className="w-4 h-4 text-slate-500" /><span>Copy</span></>}
                  </button>
                  <button onClick={handleDismiss} className="flex items-center space-x-1.5 px-3.5 py-2 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-colors ml-2" title="Dismiss Results">
                    <Trash2 className="w-4 h-4" /> <span className="hidden sm:inline">Clear</span>
                  </button>
                </div>
              </div>

              <div id="summary-content">
                <div className="flex flex-wrap gap-4 mb-8">
                  <div className="flex items-center px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg">
                    <Activity className="w-4 h-4 text-blue-500 mr-2" />
                    <span className="text-sm font-semibold text-slate-600 mr-2">Sentiment:</span>
                    <span className="text-sm font-bold text-slate-800">{currentSummary.sentiment}</span>
                  </div>
                  <div className="flex items-center px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg">
                    <BookOpen className="w-4 h-4 text-purple-500 mr-2" />
                    <span className="text-sm font-semibold text-slate-600 mr-2">Tone:</span>
                    <span className="text-sm font-bold text-slate-800">{currentSummary.tone}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="md:col-span-2 prose prose-slate max-w-none text-slate-700 leading-relaxed text-lg">
                    <h3 className="text-lg font-bold text-slate-800 mb-4 border-b pb-2">Article Summary</h3>
                    <ReactMarkdown>{currentSummary.summary || ''}</ReactMarkdown>
                  </div>

                  <div className="md:col-span-1">
                    <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-5">
                      <h3 className="text-sm font-bold text-blue-800 uppercase tracking-wider mb-4 flex items-center">
                        <Brain className="w-4 h-4 mr-2" /> Key Vocabulary
                      </h3>
                      <ul className="space-y-4">
                        {currentSummary.key_terms && currentSummary.key_terms.map((item, index) => (
                          <li key={index} className="text-sm">
                            <span className="font-bold text-slate-800 block mb-0.5">{item.term}</span>
                            <span className="text-slate-600">{item.definition}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              {/* Chat Interface */}
              <div className="mt-12 border-t border-slate-100 pt-8">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center">
                  <MessageSquare className="w-5 h-5 mr-2 text-blue-600" /> Chat with this Article
                </h3>

                <div className="bg-slate-50 rounded-xl p-4 mb-4 max-h-80 overflow-y-auto space-y-4">
                  {currentChatHistory.length === 0 ? (
                    <p className="text-slate-500 text-sm text-center py-4">Ask a specific question about the text. The AI will find the answer for you.</p>
                  ) : (
                    currentChatHistory.map((msg, idx) => (
                      <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white border border-slate-200 text-slate-700 rounded-bl-none shadow-sm'}`}>
                          <div className={`prose prose-sm max-w-none ${msg.role === 'user' ? 'prose-invert' : ''}`}>
                            <ReactMarkdown>{String(msg.content || '')}</ReactMarkdown>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                  {isChatting && (
                    <div className="flex justify-start">
                      <div className="bg-white border border-slate-200 text-slate-500 rounded-2xl rounded-bl-none px-4 py-3 text-sm shadow-sm flex items-center space-x-2">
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
                    placeholder="Ask a question..."
                    className="flex-1 p-3 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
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