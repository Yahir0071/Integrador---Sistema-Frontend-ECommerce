import { isUnread, markOrderDecisionsRead, orderDecisions, subscribeOrderNotices, latestNoticeOrders, refreshOrderNotices } from '../../core/order-notices.js';
import { el, clearElement } from '../../shared/dom.js';
import { formatMoney, formatDateTime } from '../../shared/format.js';
import { orderStatus } from '../../core/orders.api.js';

/**
 * Renderiza la página de Mis Pedidos (`/pedidos`).
 * Módulo de lista de compras del cliente: resumen de órdenes, fechas, totales y estado de preparación.
 *
 * @param {HTMLElement} container
 */
export function mountOrdersPage(container) {
  clearElement(container);

  let destroyed = false;
  let orders = [];
  let loading = false;
  let errorText = '';
  let showingNotifications = false;

  const page = el('div', { className: 'container order-page' });
  container.appendChild(page);

  async function load() {
    if (loading) return;
    loading = true;
    errorText = '';
    render();
    try {
      const items = await refreshOrderNotices();
      if (destroyed) return;
      orders = Array.isArray(items) ? items : [];
      loading = false;
      render();
    } catch {
      if (destroyed) return;
      loading = false;
      errorText = 'No pudimos cargar tus pedidos. Inténtalo nuevamente.';
      render();
    }
  }

  function render() {
    clearElement(page);

    page.appendChild(
      el(
        'header',
        { className: 'page-heading' },
        el('span', { className: 'eyebrow', text: 'TU CUENTA' }),
        el('h1', { text: 'Mis pedidos' }),
        el('p', { text: 'Consulta el pago, la preparación y el recojo de tus compras.' }),
        el('button', {
          type: 'button',
          className: 'text-button',
          disabled: loading,
          text: 'Actualizar pedidos',
          onClick: () => load()
        })
      )
    );

    if (errorText) {
      page.appendChild(el('p', { className: 'order-error', role: 'alert', text: errorText }));
    }

    if (loading) {
      page.appendChild(el('p', { role: 'status', text: 'Cargando pedidos…' }));
    }

    if (loading || errorText) return;

    const decisions = orderDecisions(latestNoticeOrders(orders));
    const views = el('div', { className: 'order-view-switch', role: 'group', 'aria-label': 'Vistas de mis pedidos' });
    for (const [isNotifications, text] of [[false, 'Pedidos'], [true, 'Notificaciones']]) {
      views.append(el('button', {
        type: 'button', text, 'aria-pressed': String(showingNotifications === isNotifications),
        onClick: () => {
          if (showingNotifications === isNotifications) return;
          showingNotifications = isNotifications;
          render();
          page.querySelector('.order-view-switch [aria-pressed="true"]').focus();
        }
      }, isNotifications && el('span', { className: 'order-tab-indicator', hidden: true },
        el('span', { className: 'order-unread-dot', 'aria-hidden': 'true' }),
        el('span', { className: 'visually-hidden', text: 'Hay notificaciones sin leer' })
      )));
    }
    page.append(views);
    renderIndicator();

    if (showingNotifications) {
      const list = el('section', { 'aria-labelledby': 'order-notifications' },
        el('h2', { id: 'order-notifications', text: 'Notificaciones de pedidos' }));
      if (!decisions.length) list.append(el('p', { className: 'state', text: 'Todavía no hay aprobaciones ni rechazos.' }));
      for (const { order, event, key } of decisions) {
        list.append(el('a', { className: 'panel order-card', href: '/pedidos/' + encodeURIComponent(order.id), dataset: { nav: 'true' } },
          el('div', {}, el('h3', { text: event.estado === 'PAGADO' ? 'Comprobante aprobado' : 'Comprobante rechazado' }, isUnread(key) && el('span', { className: 'order-unread-dot', 'aria-label': 'Nuevo' })),
            el('p', { text: order.numero })),
          el('time', { datetime: event.fecha, text: formatDateTime(event.fecha, true) })
        ));
      }
      page.append(list);
      markOrderDecisionsRead(decisions);
      return;
    }

    orders.forEach(order => {
      const leftCol = el(
        'div',
        {},
        el('small', { text: formatDateTime(order.creado, false) }),
        el('h2', { text: order.numero }),
        el('span', { className: 'status-pill', text: orderStatus[order.estado] || order.estado })
      );

      const rightCol = el(
        'div',
        {},
        el('strong', { text: formatMoney(order.total) }),
        el('p', { text: 'Ver detalle →' })
      );

      page.appendChild(
        el(
          'a',
          {
            className: 'panel order-card',
            href: `/pedidos/${encodeURIComponent(order.id)}`,
            dataset: { nav: 'true' }
          },
          leftCol,
          rightCol
        )
      );
    });

    if (!loading && !errorText && !orders.length) {
      page.appendChild(
        el(
          'section',
          { className: 'state' },
          el('h2', { text: 'Aún no tienes pedidos' }),
          el('p', { text: 'Elige tus productos y confirma tu compra.' }),
          el('a', { className: 'button', href: '/productos', dataset: { nav: 'true' }, text: 'Ver productos' })
        )
      );
    }
  }

  function renderIndicator(unread) {
    const indicator = page.querySelector('.order-tab-indicator');
    if (indicator) indicator.hidden = !(unread ?? orderDecisions(latestNoticeOrders(orders)).some(({ key }) => isUnread(key)));
  }

  const unsubscribe = subscribeOrderNotices(unread => {
    renderIndicator(unread);
    if (showingNotifications && unread && !loading) {
      const hadTabFocus = document.activeElement?.matches('.order-view-switch button');
      render();
      if (hadTabFocus) page.querySelector('.order-view-switch [aria-pressed="true"]')?.focus();
    }
  });
  void load();

  return () => {
    destroyed = true;
    unsubscribe();
  };
}
