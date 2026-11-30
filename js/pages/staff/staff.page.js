import { el, clearElement } from '../../shared/dom.js';
import { buildApiUrl } from '../../config.js';
import { formatMoney, formatDateTime, orderStatus } from '../../shared/format.js';

const STAFF_TOKEN_KEY = 'nova.staff.access';
const STAFF_USER_KEY = 'nova.staff.user';

function getStaffToken() {
  return window.sessionStorage.getItem(STAFF_TOKEN_KEY) || '';
}

function getStaffUser() {
  try {
    return JSON.parse(window.sessionStorage.getItem(STAFF_USER_KEY) || 'null');
  } catch {
    return null;
  }
}

function saveStaffSession(token, user) {
  window.sessionStorage.setItem(STAFF_TOKEN_KEY, token);
  window.sessionStorage.setItem(STAFF_USER_KEY, JSON.stringify(user));
}

function clearStaffSession() {
  window.sessionStorage.removeItem(STAFF_TOKEN_KEY);
  window.sessionStorage.removeItem(STAFF_USER_KEY);
}

async function staffFetch(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  const token = getStaffToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(buildApiUrl(path), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  if (res.status === 401) {
    clearStaffSession();
  }

  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { mensaje: text };
  }

  if (!res.ok) {
    throw new Error(data?.mensaje || data?.message || `Error HTTP ${res.status}`);
  }
  return data;
}

/**
 * Portal web de gestión para personal autorizado (`/personal`).
 * Permite iniciar sesión como ADMINISTRADOR/VENDEDOR, revisar comprobantes de pago,
 * aprobar/rechazar pedidos, avanzar preparación y validar códigos de recojo.
 * @param {HTMLElement} container
 */
export function mountStaffPage(container) {
  clearElement(container);

  let staff = getStaffUser();
  let orders = [];
  let filterStatus = 'TODOS';
  let loading = false;
  let feedback = '';
  let errorMsg = '';
  let activeReceiptUrl = null;

  const page = el('div', { className: 'container order-page staff-page' });
  container.appendChild(page);

  function revokeReceipt() {
    if (activeReceiptUrl) {
      URL.revokeObjectURL(activeReceiptUrl);
      activeReceiptUrl = null;
    }
  }

  async function loadOrders() {
    loading = true;
    errorMsg = '';
    render();
    try {
      orders = await staffFetch('/api/personal/pedidos');
    } catch (err) {
      errorMsg = err.message || 'No se pudieron cargar los pedidos.';
      if (!getStaffToken()) staff = null;
    } finally {
      loading = false;
      render();
    }
  }

  async function runAction(orderId, action, payload = {}) {
    errorMsg = '';
    feedback = '';
    try {
      await staffFetch(`/api/personal/pedidos/${orderId}/${action}`, { method: 'POST', body: payload });
      feedback = `Pedido #${orderId}: acción "${action}" aplicada correctamente.`;
      await loadOrders();
    } catch (err) {
      errorMsg = err.message || 'No se pudo completar la acción.';
      render();
    }
  }

  async function openReceiptModal(order) {
    revokeReceipt();
    const modal = el('div', { className: 'staff-modal', role: 'dialog', 'aria-modal': 'true' });
    const box = el('div', { className: 'panel staff-modal-box' },
      el('div', { className: 'staff-modal-header' },
        el('h2', { text: `Comprobante · ${order.numero}` }),
        el('button', {
          type: 'button',
          className: 'text-button',
          text: 'Cerrar ✕',
          onClick: () => {
            revokeReceipt();
            modal.remove();
          }
        })
      ),
      el('p', { className: 'state', text: 'Cargando imagen del comprobante…' })
    );
    modal.appendChild(box);
    modal.addEventListener('click', e => {
      if (e.target === modal) {
        revokeReceipt();
        modal.remove();
      }
    });
    document.body.appendChild(modal);

    try {
      const res = await fetch(buildApiUrl(`/api/personal/pedidos/${order.id}/comprobante`), {
        headers: { Authorization: `Bearer ${getStaffToken()}` }
      });
      if (!res.ok) throw new Error('No se encontró la imagen del comprobante.');
      const blob = await res.blob();
      activeReceiptUrl = URL.createObjectURL(blob);
      const stateP = box.querySelector('.state');
      if (stateP) stateP.remove();
      box.appendChild(
        el('img', {
          src: activeReceiptUrl,
          alt: `Comprobante del pedido ${order.numero}`,
          className: 'staff-receipt-img'
        })
      );
    } catch (err) {
      const stateP = box.querySelector('.state');
      if (stateP) stateP.textContent = err.message;
    }
  }

  function renderLogin() {
    const userInput = el('input', { id: 'staff-user', type: 'text', placeholder: 'Ej. admin', required: true });
    const passInput = el('input', { id: 'staff-pass', type: 'password', placeholder: '••••••••', required: true });
    const errP = el('p', { className: 'form-error', role: 'alert', hidden: !errorMsg, text: errorMsg });
    const btn = el('button', { type: 'submit', className: 'button', text: 'Ingresar al panel' });

    const form = el(
      'form',
      { noValidate: true },
      el('label', { htmlFor: 'staff-user', text: 'Usuario del personal' }),
      userInput,
      el('label', { htmlFor: 'staff-pass', text: 'Contraseña' }),
      passInput,
      errP,
      btn
    );

    form.addEventListener('submit', async e => {
      e.preventDefault();
      errP.hidden = true;
      const username = userInput.value.trim();
      const password = passInput.value;
      if (!username || !password) {
        errP.textContent = 'Ingresa tu usuario y contraseña.';
        errP.hidden = false;
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Verificando…';
      try {
        const res = await staffFetch('/api/personal/auth/login', {
          method: 'POST',
          body: { username, password }
        });
        saveStaffSession(res.accessToken, {
          nombreCompleto: res.nombreCompleto || res.username,
          rol: res.rol,
          username: res.username
        });
        staff = getStaffUser();
        errorMsg = '';
        await loadOrders();
      } catch (err) {
        errP.textContent = err.message || 'Credenciales incorrectas.';
        errP.hidden = false;
        btn.disabled = false;
        btn.textContent = 'Ingresar al panel';
      }
    });

    page.append(
      el('header', { className: 'page-heading' },
        el('span', { className: 'eyebrow', text: 'ACCESO INTERNO · COMERCIAL NOVA' }),
        el('h1', { text: 'Panel de Gestión de Pedidos' }),
        el('p', { text: 'Exclusivo para personal autorizado (Administrador / Vendedor).' })
      ),
      el('div', { className: 'panel auth-panel', style: 'max-width: 460px;' },
        el('h2', { text: 'Iniciar sesión' }),
        form
      )
    );
  }

  function renderDashboard() {
    const codeInput = el('input', { type: 'text', placeholder: 'Código de recojo (ej. NV-...)', className: 'staff-code-input' });
    const deliverBtn = el('button', {
      type: 'button',
      className: 'button',
      text: 'Entregar pedido',
      onClick: async () => {
        const codigo = codeInput.value.trim();
        if (!codigo) return;
        errorMsg = '';
        feedback = '';
        try {
          const delivered = await staffFetch('/api/personal/pedidos/entregar', { method: 'POST', body: { codigo } });
          feedback = `Pedido ${delivered.numero} entregado correctamente.`;
          codeInput.value = '';
          await loadOrders();
        } catch (err) {
          errorMsg = err.message;
          render();
        }
      }
    });

    const filterSelect = el('select', { className: 'staff-filter-select' },
      ...[
        ['TODOS', 'Todos los estados'],
        ['PENDIENTE_VERIFICACION', 'Pendiente de verificación'],
        ['PENDIENTE_PAGO', 'Pendiente de pago'],
        ['PAGADO', 'Pagado'],
        ['EN_PREPARACION', 'En preparación'],
        ['LISTO_PARA_RECOJO', 'Listo para recojo'],
        ['ENTREGADO', 'Entregado']
      ].map(([val, label]) => {
        const opt = el('option', { value: val, text: label });
        if (val === filterStatus) opt.selected = true;
        return opt;
      })
    );
    filterSelect.addEventListener('change', () => {
      filterStatus = filterSelect.value;
      render();
    });

    const headerBar = el('div', { className: 'staff-topbar' },
      el('div', {},
        el('span', { className: 'eyebrow', text: `PERSONAL · ${staff?.rol || ''}` }),
        el('h1', { text: `Hola, ${staff?.nombreCompleto || staff?.username || 'Personal'}` })
      ),
      el('div', { className: 'staff-topbar-actions' },
        el('button', { type: 'button', className: 'button button-secondary', text: 'Actualizar', onClick: () => loadOrders() }),
        el('button', {
          type: 'button',
          className: 'text-button',
          text: 'Cerrar sesión',
          onClick: () => {
            clearStaffSession();
            staff = null;
            orders = [];
            render();
          }
        })
      )
    );

    const toolsBar = el('div', { className: 'panel staff-tools' },
      el('div', { className: 'staff-tool-group' },
        el('strong', { text: 'Filtrar:' }),
        filterSelect
      ),
      el('div', { className: 'staff-tool-group' },
        codeInput,
        deliverBtn
      )
    );

    page.append(headerBar, toolsBar);

    if (feedback) page.appendChild(el('p', { className: 'profile-success', role: 'status', text: feedback }));
    if (errorMsg) page.appendChild(el('p', { className: 'form-error', role: 'alert', text: errorMsg }));

    if (loading) {
      page.appendChild(el('p', { className: 'state', text: 'Cargando pedidos web…' }));
      return;
    }

    const visible = filterStatus === 'TODOS' ? orders : orders.filter(o => o.estado === filterStatus);
    if (visible.length === 0) {
      page.appendChild(el('div', { className: 'panel' }, el('p', { className: 'state', text: 'No hay pedidos en este estado.' })));
      return;
    }

    const list = el('div', { className: 'staff-grid' });
    visible.forEach(order => {
      const actions = el('div', { className: 'staff-card-actions' });

      if (order.tieneComprobante) {
        actions.appendChild(el('button', {
          type: 'button',
          className: 'button button-secondary',
          text: 'Ver comprobante',
          onClick: () => openReceiptModal(order)
        }));
      }

      if (order.estado === 'PENDIENTE_VERIFICACION') {
        actions.append(
          el('button', {
            type: 'button',
            className: 'button',
            text: 'Aprobar pago',
            onClick: () => runAction(order.id, 'aprobar', { confirmado: true })
          }),
          el('button', {
            type: 'button',
            className: 'text-button staff-reject-btn',
            text: 'Rechazar',
            onClick: () => {
              const motivo = window.prompt('Motivo del rechazo (mínimo 5 caracteres):');
              if (motivo && motivo.trim().length >= 5) {
                runAction(order.id, 'rechazar', { motivo: motivo.trim() });
              }
            }
          })
        );
      } else if (order.estado === 'PAGADO') {
        actions.appendChild(el('button', {
          type: 'button',
          className: 'button',
          text: 'Pasar a preparación',
          onClick: () => runAction(order.id, 'preparar')
        }));
      } else if (order.estado === 'EN_PREPARACION') {
        actions.appendChild(el('button', {
          type: 'button',
          className: 'button',
          text: 'Marcar listo para recojo',
          onClick: () => runAction(order.id, 'listo')
        }));
      }

      const itemsList = el('ul', { className: 'staff-items' },
        ...(order.lineas || []).map(l =>
          el('li', { text: `${l.cantidad} × ${l.nombre} (${formatMoney(l.precio)})` })
        )
      );

      list.appendChild(el('article', { className: 'panel staff-order-card' },
        el('div', { className: 'staff-card-head' },
          el('div', {},
            el('strong', { text: order.numero }),
            el('div', { className: 'staff-meta', text: `${order.cliente || 'Cliente'} · ${formatDateTime(order.creado, true)}` })
          ),
          el('span', { className: 'status-pill', text: orderStatus[order.estado] || order.estado })
        ),
        itemsList,
        el('div', { className: 'staff-card-footer' },
          el('strong', { text: `Total: ${formatMoney(order.total)}` }),
          order.codigoRecojo ? el('span', { className: 'staff-meta', text: `Código: ${order.codigoRecojo}` }) : null
        ),
        actions
      ));
    });

    page.appendChild(list);
  }

  function render() {
    clearElement(page);
    if (!getStaffToken() || !staff) {
      renderLogin();
    } else {
      renderDashboard();
    }
  }

  if (getStaffToken() && staff) {
    loadOrders();
  } else {
    render();
  }

  return () => {
    revokeReceipt();
  };
}
