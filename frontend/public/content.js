// public/content.js

function extractArticleText() {
  // Try to find the main article container first
  const articleNode = document.querySelector('article') || document.querySelector('main');
  
  // If an article tag exists, grab its paragraphs. Otherwise, grab all paragraphs on the page.
  const rootNode = articleNode ? articleNode : document;
  const paragraphs = rootNode.querySelectorAll('p, h1, h2, h3, li');
  
  let extractedText = Array.from(paragraphs)
    .map(p => p.innerText.trim())
    .filter(text => text.length > 20) // Ignore tiny UI text snippets
    .join('\n\n');

  return extractedText || "No readable article text found on this page.";
}

// Send the extracted text back to the React popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "EXTRACT_TEXT") {
    sendResponse({ text: extractArticleText() });
  }
});


async function extractYouTubeFromBrowser() {
  const url = window.location.href;
  const match = url.match(/(?:v=|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (!match) return null;

  const videoId = match[1];
  const title = (document.title || '').replace(/\s*-\s*YouTube$/i, '').trim();

  // Pull captionTracks from the page's embedded ytInitialPlayerResponse
  let captionTracks = null;
  try {
    const scripts = Array.from(document.querySelectorAll('script'));
    for (const s of scripts) {
      const txt = s.textContent || '';
      if (txt.includes('captionTracks')) {
        const tracksMatch = txt.match(/"captionTracks":(\[.*?\])/);
        if (tracksMatch) {
          captionTracks = JSON.parse(tracksMatch[1]);
          break;
        }
      }
    }
  } catch {
    captionTracks = null;
  }

  if (!captionTracks || captionTracks.length === 0) {
    return { isYouTube: true, url, videoId, title, segments: null };
  }

  // Prefer manual English -> any English -> first available track
  const track =
    captionTracks.find((t) => t.languageCode?.startsWith('en') && t.kind !== 'asr') ||
    captionTracks.find((t) => t.languageCode?.startsWith('en')) ||
    captionTracks[0];

  try {
    const sep = track.baseUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${track.baseUrl}${sep}fmt=json3`);
    const json = await res.json();
    const segments = (json.events || [])
      .filter((ev) => Array.isArray(ev.segs))
      .map((ev) => ({
        start: (ev.tStartMs || 0) / 1000,
        text: ev.segs.map((seg) => seg.utf8 || '').join('').replace(/\s+/g, ' ').trim(),
      }))
      .filter((s) => s.text.length > 0);

    return { isYouTube: true, url, videoId, title, segments };
  } catch {
    return { isYouTube: true, url, videoId, title, segments: null };
  }
}

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action === 'EXTRACT_TEXT') {
    const isYT = /(?:youtube\.com|youtu\.be)/i.test(window.location.hostname);
    if (isYT) {
      extractYouTubeFromBrowser().then((ytData) => sendResponse(ytData));
      return true; // Keep message channel open for async response
    }
    const text = document.body?.innerText?.trim() || '';
    sendResponse({ isYouTube: false, text, url: window.location.href, title: document.title });
  }
  return false;
});