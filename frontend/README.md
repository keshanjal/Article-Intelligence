Article Intelligence — Grounded Multi-Lens StudioArticle Intelligence is a multilingual AI summarizer and grounded research studio available as both a Web Application and a Chrome Extension. It transforms web articles, pasted text, PDF/DOCX documents, YouTube videos, and podcasts into actionable, citation-grounded insights with adaptive reading levels, sentiment & bias audits, 6 specialized analysis lenses, cross-document synthesis, neural text-to-speech, and a real-time chat interface.Built with React (Vite + Tailwind CSS), FastAPI, PostgreSQL, and Groq for blazing-fast structured AI inference.Key CapabilitiesCore Summarization & Adaptive ComprehensionMultilingual Support (21 Languages): Generate summaries, vocabulary glossaries, audio playback, and Q&A across English, Hindi, Spanish, French, German, Arabic, Japanese, Chinese (Mandarin), Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Urdu, Portuguese, Russian, Italian, and Korean—with automatic RTL layout support for Arabic and Urdu.Adaptive Length & Reading Levels: Tailor summary density (Short, Detailed, Key points) and reading complexity (Elementary, General Public, Academic) on the fly, with preferences persisted locally.Sentiment, Tone & Vocabulary Extraction: Instant emotional sentiment classification, writing tone detection, and domain-specific key term extraction with clear definitions.Readability & Compression Metrics: Real-time word counts, estimated read times, readability scores, and compression ratios for every analyzed source.Six Specialized Analysis LensesAnalyze any source through six structured analytical modes tailored to different workflows:Quick Brief & Fact Check: Three ultra-concise TL;DR bullets, a one-sentence bottom-line takeaway, and an evidence-grounded reliability verdict.Study Companion: Prerequisite concepts, structured topic-to-subtopic hierarchies, interactive multiple-choice self-test quizzes with [P#] explanations, and active-recall flashcards.Executive Brief: Strategic bottom-line impact, extracted KPIs and figures, balanced pros and cons, operational risks, and prioritized action items with deadlines.Deep Literature Audit: Primary research question or hypothesis, methodology, sample and data basis, citation-anchored core findings, and methodological limitations.Repurpose Studio: Scroll-stopping opening hooks, quotable stats, sequential LinkedIn/X thread outlines, and ready-to-publish newsletter blurbs.Clause & Risk Scanner: Key obligations, deadlines, financial terms, and severity-rated clauses (High / Medium / Low) verified against verbatim source quotes.Grounded Citations, Audits & Visual Mapping[P#] Paragraph Grounding & Verification: Summary claims map directly to numbered source paragraphs ([P1], [P2], ...) with automated verbatim quote matching vs. paraphrase verification.Interactive Source Drawer: Slide-over passage inspector that jumps straight to any cited [P#] paragraph and highlights the exact anchor quote.Fact, Opinion & Bias Audit Panel: Evaluates factual density against subjective framing, bias indicators, and unsupported claims.Key Entities & Figures: Filterable entity table (Person, Organization, Location, Date, Metric) linking each item back to its source paragraph.Visual Argument Mind Map: Maps the central thesis, supporting claims, and counterarguments with one-click Mermaid diagram export.Multimodal Ingestion & Long-Document ProcessingFlexible Input Modes: Analyze pasted text, web article URLs, .pdf / .docx / .txt files, YouTube videos, podcasts, or the active browser tab.YouTube Video Intelligence: Extracts timestamped video captions with clickable chapter jump links (&t=...s) and seamless Chrome Extension Current Tab fallback.Podcast & Audio Transcription: Resolves podcast RSS feeds, direct audio URLs, and local .mp3 / .m4a / .wav uploads via Groq Whisper (whisper-large-v3-turbo) with interactive audio chapter playback.Paced Map-Reduce Chunking: Long documents automatically split along paragraph boundaries with serialized token-budget pacing to process large files reliably while preserving original [P#] paragraph IDs.Interactive Workspace, Synthesis & SharingReal-Time Article Chat: Grounded Q&A over the active document or transcript with clickable [P#] citations and persistent per-item conversation threads.Multi-Document Compare & Cross-Doc Q&A: Select 2–5 saved history items to synthesize agreements, contradictions, and unique insights, or ask questions across multiple sources simultaneously.Public Share Links & Rich OG Previews: Generate read-only /s/<slug> share links with Open Graph meta tags for Slack, LinkedIn, and WhatsApp unfurls, plus downloadable PNG summary cards.One-Click Webhook Integrations: Save and push formatted intelligence reports directly to Slack, Discord, Microsoft Teams, or custom webhooks.Neural Text-to-Speech & Clean Exports: Listen to summaries in 21 languages via edge-tts neural voices (with automatic gTTS fallback), copy formatted Markdown, or export .txt and print-ready .pdf reports.Chrome Extension (Manifest V3): Summarize the active browser tab in one click or highlight text and links to analyze directly from the right-click context menu.Accounts, Caching & Light/Dark Studio UI: JWT authentication, SHA-256 lens-aware PostgreSQL caching for instant repeat lookups, independent per-tab workspace state, session restoration across refreshes, keyboard shortcuts (Ctrl/⌘ + Enter), and unified light/dark themes.Tech StackLayerTechnologiesFrontendReact 18, Vite, Tailwind CSS, Lucide Icons, react-markdownExtensionChrome Manifest V3 (chrome.tabs, chrome.scripting, chrome.storage, Context Menus)BackendPython 3.11+, FastAPI, Uvicorn, SQLAlchemy, Alembic, Pydantic v2DatabasePostgreSQL (SummaryCache, User, UserHistory, ChatMessage, UserIntegration)AI & MediaGroq API (Strict JSON Schema Structured Outputs & whisper-large-v3-turbo), edge-tts, gTTSDeploymentVercel (Frontend), Render (Backend API + PostgreSQL)Project Structure├── backend/
│   ├── alembic/                  # Database schema migrations
│   ├── services/
│   │   ├── chunker.py            # Paced Map-Reduce chunking & relevance retrieval for /api/chat
│   │   ├── extractor.py          # URL, PDF, DOCX, and TXT text extraction
│   │   ├── lenses.py             # Pydantic Strict JSON schemas & sanitization for all 6 lenses
│   │   ├── media_extractor.py    # YouTube captions & Groq Whisper podcast transcription
│   │   ├── metrics.py            # Paragraph indexing, readability & verbatim quote matching
│   │   ├── summarizer.py         # Groq structured inference & chat orchestration
│   │   ├── synthesis.py          # Multi-document comparison & cross-doc Q&A
│   │   └── webhooks.py           # Slack, Discord, Teams & custom webhook formatters
│   ├── auth.py                   # JWT authentication & user routes
│   ├── database.py               # SQLAlchemy engine & session dependency
│   ├── main.py                   # FastAPI endpoints, caching, TTS, share OG previews & history
│   ├── models.py                 # ORM models
│   ├── schemas.py                # Request/response Pydantic models
│   └── requirements.txt
├── frontend/
│   ├── public/                   # Chrome Extension manifest.json & content.js
│   └── src/
│       ├── components/
│       │   ├── ArgumentMindMap.jsx
│       │   ├── AuditPanel.jsx
│       │   ├── AuthModal.jsx
│       │   ├── CompareModal.jsx
│       │   ├── EntitiesPanel.jsx
│       │   ├── HistorySidebar.jsx
│       │   ├── LensDashboard.jsx
│       │   ├── MetricsStrip.jsx
│       │   ├── ShareModal.jsx
│       │   └── SourceDrawer.jsx
│       └── App.jsx
└── README.md
Local Setup & Installation1. Backend Setupcd backend
python -m venv venv
source venv/bin/activate        # On Windows: venv\Scripts\activate
pip install -r requirements.txt
Create a backend/.env file:GROQ_API_KEY=your_groq_api_key
DATABASE_URL=postgresql://user:password@localhost:5432/article_intelligence
JWT_SECRET_KEY=your_super_secret_jwt_key
DEV_FRONTEND_URL=http://localhost:5173
FRONTEND_URL=https://article-intelligence-seven.vercel.app

# Optional model overrides
GROQ_SUMMARY_MODEL=openai/gpt-oss-20b
GROQ_FALLBACK_MODEL=llama-3.3-70b-versatile
Run database migrations and start the FastAPI server:alembic upgrade head
uvicorn main:app --reload --port 8000
2. Frontend Setupcd frontend
npm install
npm run dev
The web app runs at http://localhost:5173 and automatically connects to http://127.0.0.1:8000 in development mode.3. Chrome Extension Setup (Optional)Build the frontend bundle:cd frontend && npm run build
Open chrome://extensions/ in Chrome and enable Developer mode.Click Load unpacked and select the frontend/dist directory.API OverviewMethodEndpointDescriptionPOST/api/summarize/textAnalyze pasted text with lens, language, length & level optionsPOST/api/summarize/urlExtract & analyze a web article or YouTube URLPOST/api/summarize/fileParse & analyze .pdf, .docx, .txt, or audio uploadsPOST/api/summarize/youtubeExtract timestamped YouTube captions & summarizePOST/api/summarize/podcastResolve RSS/audio URL, transcribe with Whisper & summarizePOST/api/chatGrounded [P#] Q&A over the active documentPOST/api/ttsGenerate neural speech audio for a summaryPOST/api/workspace/compareSynthesize agreements & contradictions across 2–5 saved itemsPOST/api/workspace/compare/chatCross-document Q&A across multiple saved itemsPOST/api/share/createCreate a public share slug for an analysisGET/s/{slug}Open Graph rich preview & redirect for shared linksPOST/api/share/webhookDeliver formatted summary to Slack, Discord, Teams, or webhookGET/api/historyFetch authenticated user's saved analyses and chat threads