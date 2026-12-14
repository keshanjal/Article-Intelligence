const VISITOR_KEY = 'ai_visitor_id';
const SESSION_VISIT_KEY = 'ai_visit_tracked';

export function getVisitorId() {
  let id = localStorage.getItem(VISITOR_KEY);
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VISITOR_KEY, id);
  }
  return id;
}

export function trackPageVisit(apiBase, authToken) {
  if (sessionStorage.getItem(SESSION_VISIT_KEY)) return;
  sessionStorage.setItem(SESSION_VISIT_KEY, '1');

  const headers = {
    'Content-Type': 'application/json',
    'X-Visitor-Id': getVisitorId(),
  };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  fetch(`${apiBase}/api/analytics/event`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      event_type: 'page_visit',
      visitor_id: getVisitorId(),
    }),
    keepalive: true,
  }).catch(() => {});
}