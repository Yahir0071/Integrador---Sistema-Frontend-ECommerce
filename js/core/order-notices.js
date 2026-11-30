import { ordersApi } from './orders.api.js';

const INTERVAL_MS = 30000;
const listeners = new Set();
let session = null;

export function orderDecisions(orders) {
  return orders.flatMap(order => (order.eventos || [])
    .filter(event => event.estado === 'PAGADO' || event.estado === 'RECHAZADO')
    .map(event => ({ order, event, key: JSON.stringify([order.id, event.estado, event.fecha]) })))
    .sort((a, b) => String(b.event.fecha).localeCompare(String(a.event.fecha)));
}

export function isUnread(key) {
  return Boolean(session && !session.seen.has(key));
}

function publish() {
  const unread = Boolean(session && [...session.keys].some(isUnread));
  for (const listener of listeners) listener(unread);
}

export function subscribeOrderNotices(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function markOrderDecisionsRead(decisions) {
  if (!session) return;
  for (const { key } of decisions) session.seen.add(key);
  try { localStorage.setItem(session.storageKey, JSON.stringify([...session.seen])); }
  catch { /* Keep read state in memory when storage is unavailable. */ }
  publish();
}

function updateOrderNotices(orders) {
  if (!session) return;
  session.orders = orders;
  const decisions = orderDecisions(orders);
  session.keys = new Set(decisions.map(({ key }) => key));
  publish();
}

export function latestNoticeOrders(fallback) {
  return session?.orders ?? fallback;
}

export function refreshOrderNotices() {
  const current = session;
  if (!current) return ordersApi.list();
  if (current.request) return current.request;
  clearTimeout(current.timer);
  current.request = ordersApi.list({ signal: current.controller.signal })
    .then(orders => {
      if (session !== current) return [];
      const items = Array.isArray(orders) ? orders : [];
      updateOrderNotices(items);
      return items;
    })
    .finally(() => {
      current.request = null;
      if (session === current) current.timer = setTimeout(backgroundRefresh, INTERVAL_MS);
    });
  return current.request;
}

function backgroundRefresh() {
  // Preserve unread notices during transient failures.
  void refreshOrderNotices().catch(() => {});
}

export function watchOrderNotices(user) {
  const id = user?.rol === 'CLIENTE' && user.id != null ? String(user.id) : null;
  if ((session?.id ?? null) === id) return;
  if (session) {
    clearTimeout(session.timer);
    session.controller.abort();
  }
  session = null;
  if (id !== null) {
    const storageKey = `nova.order-decisions.read.v1:${id}`;
    let seen = [];
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) seen = saved;
    } catch { /* Ignore unavailable storage or invalid records. */ }
    session = { id, storageKey, seen: new Set(seen), keys: new Set(), controller: new AbortController() };
    backgroundRefresh();
  }
  publish();
}
