import { authStore } from './core/auth.store.js';
import { mountHomePage } from './pages/home/home.page.js';
import { mountCatalogPage } from './pages/catalog/catalog.page.js';
import { mountDetailPage } from './pages/detail/detail.page.js';
import { mountCartPage } from './pages/cart/cart.page.js';
import { mountAuthPage } from './pages/auth/auth.page.js';
import { mountCheckoutPage } from './pages/checkout/checkout.page.js';
import { mountOrdersPage } from './pages/orders/orders.page.js';
import { mountOrderDetailPage } from './pages/orders/order-detail.page.js';
import { mountComplaintsPage } from './pages/complaints/complaints.page.js';
import { mountProfilePage } from './pages/profile/profile.page.js';
import { mountStaffPage } from './pages/staff/staff.page.js';
import { mountNotFoundPage } from './pages/not-found/not-found.page.js';

let currentCleanup = null;
let onRouteChangeCallback = null;
let navigationId = 0;

/**
 * Registra un listener que se invoca cada vez que cambia la ruta activa.
 * @param {(pathname: string) => void} cb
 */
export function setRouteChangeListener(cb) {
  onRouteChangeCallback = cb;
}

/**
 * Navega programáticamente usando la History API sin recargar el navegador.
 * @param {string} url
 * @param {{ replace?: boolean }} [options]
 */
export function navigateTo(url, options = {}) {
  const resolved = new URL(url, window.location.origin);
  const fullPath = `${resolved.pathname}${resolved.search}${resolved.hash}`;

  if (options.replace) {
    window.history.replaceState({}, '', fullPath);
  } else if (fullPath !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.pushState({}, '', fullPath);
  }

  void handleCurrentRoute();
}

/**
 * Evalúa la URL actual, aplica `checkoutGuard` en rutas protegidas y monta la página correspondiente.
 * Equivalente exacto de `app.routes.ts` y `withInMemoryScrolling`.
 */
export async function handleCurrentRoute() {
  const activeNavigation = ++navigationId;
  const rawPath = window.location.pathname || '/';
  const pathname = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') || '/' : rawPath;
  const search = window.location.search || '';
  const hash = window.location.hash || '';
  const queryParams = new URLSearchParams(search);
  const mainEl = document.getElementById('contenido');
  if (!mainEl) return;

  // Determine route match
  let route = null;
  let params = {};

  if (pathname === '/' || pathname === '/index.html') {
    route = { mount: mountHomePage, title: 'La Bodega · Cerca de ti', protected: false };
  } else if (pathname === '/productos') {
    route = { mount: mountCatalogPage, title: 'Productos · La Bodega', protected: false };
  } else if (/^\/productos\/([^/]+)$/.test(pathname)) {
    const match = pathname.match(/^\/productos\/([^/]+)$/);
    params = { id: decodeURIComponent(match[1]) };
    route = { mount: mountDetailPage, title: 'Detalle del producto · La Bodega', protected: false };
  } else if (pathname === '/carrito') {
    route = { mount: mountCartPage, title: 'Tu carrito · La Bodega', protected: false };
  } else if (pathname === '/ingresar') {
    route = {
      mount: (container, ctx) => mountAuthPage(container, { ...ctx, register: false }),
      title: 'Ingresar · La Bodega',
      protected: false
    };
  } else if (pathname === '/registro') {
    route = {
      mount: (container, ctx) => mountAuthPage(container, { ...ctx, register: true }),
      title: 'Crear cuenta · La Bodega',
      protected: false
    };
  } else if (pathname === '/checkout') {
    route = { mount: mountCheckoutPage, title: 'Revisa tu compra · La Bodega', protected: true };
  } else if (pathname === '/pedidos') {
    route = { mount: mountOrdersPage, title: 'Mis pedidos · La Bodega', protected: true };
  } else if (pathname === '/perfil') {
    route = { mount: mountProfilePage, title: 'Mi perfil · La Bodega', protected: true };
  } else if (pathname === '/personal') {
    route = { mount: mountStaffPage, title: 'Gestión de Pedidos · Comercial Nova', protected: false };
  } else if (/^\/pedidos\/([^/]+)$/.test(pathname)) {
    const match = pathname.match(/^\/pedidos\/([^/]+)$/);
    params = { id: decodeURIComponent(match[1]) };
    route = { mount: mountOrderDetailPage, title: 'Tu pedido · La Bodega', protected: true };
  } else if (pathname === '/libro-de-reclamaciones' || pathname === '/reclamaciones') {
    route = {
      mount: mountComplaintsPage,
      title: 'Libro de Reclamaciones · La Bodega',
      protected: false
    };
  } else {
    route = {
      mount: container => mountNotFoundPage(container, { pathname }),
      title: 'Página no encontrada · La Bodega',
      protected: false
    };
  }

  // checkoutGuard: exige sesión válida antes de entrar a /checkout, /pedidos o /pedidos/:id
  if (route.protected) {
    const ok = await authStore.ensureSession();
    // Una navegación posterior es la única que puede montar o redirigir.
    if (activeNavigation !== navigationId) return;
    if (!ok) {
      const targetUrl = `${pathname}${search}`;
      window.history.replaceState({}, '', `/ingresar?continuar=${encodeURIComponent(targetUrl)}`);
      return await handleCurrentRoute();
    }
  }

  if (typeof currentCleanup === 'function') {
    try {
      currentCleanup();
    } catch {
      /* ignore cleanup error */
    }
    currentCleanup = null;
  }

  document.title = route.title;

  if (typeof onRouteChangeCallback === 'function') {
    onRouteChangeCallback(pathname === '/index.html' ? '/' : pathname);
  }

  currentCleanup = route.mount(mainEl, { params, queryParams }) || null;

  // Scroll restoration or anchor scrolling
  if (hash && hash.length > 1) {
    const anchorId = decodeURIComponent(hash.slice(1));
    requestAnimationFrame(() => {
      if (activeNavigation !== navigationId) return;
      const target = document.getElementById(anchorId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  } else {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }
}
