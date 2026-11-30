import { formatMoney } from "../../shared/format.js";
import { el, clearElement } from "../../shared/dom.js";
import { CONFIG } from "../../config.js";
import { authStore } from "../../core/auth.store.js";
import { cartStore } from "../../core/cart.store.js";
import { catalogStore } from "../../core/catalog.store.js";
import { ordersApi } from "../../core/orders.api.js";
import { createStoreMapLink } from "../../shared/store-info.js";
import { navigateTo } from "../../router.js";
import {
  PAYMENT_INFO,
  createPaymentQr,
  createCheckoutStep,
  createPaymentMethods,
  createPurchaseSummary,
} from "../../shared/purchase-ui.js";

function generateUUID() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  // Fallback RFC4122 v4 UUID
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Renderiza la página de Checkout (`/checkout`).
 * Módulo de confirmación de pedido: verificación de usuario, datos de recojo,
 * prevención de órdenes duplicadas (idempotencia) y pasarela de pago.
 *
 * @param {HTMLElement} container
 */
export function mountCheckoutPage(container) {
  clearElement(container);

  let destroyed = false;
  let shop = null;
  let pending = false;
  let receipt = null;
  let receiptError = "";
  let errorText = "";
  let syncNotices = [];

  const page = el("div", { className: "container order-page checkout-review" });
  container.appendChild(page);

  function clearOrderIntent() {
    try {
      sessionStorage.removeItem(CONFIG.ORDER_INTENT_KEY);
    } catch {
      /* ignore */
    }
  }

  async function loadShop() {
    errorText = "";
    syncNotices = [];
    render();
    try {
      const data = await ordersApi.shop();
      if (destroyed) return;
      shop = data;
      render();
    } catch {
      if (destroyed) return;
      errorText = "No pudimos consultar los datos de recojo. Reintenta.";
      render();
    }
  }

  async function submitOrder() {
    const lines = cartStore.lines;
    if (pending || !shop || !lines.length) return;

    if (authStore.user?.rol !== "CLIENTE") {
      errorText = "Usa una cuenta de cliente para comprar.";
      syncNotices = [];
      render();
      return;
    }

    if (shop.demo && (!receipt || !['image/png', 'image/jpeg'].includes(receipt.type) || receipt.size > 3 * 1024 * 1024)) {
      receiptError = receipt ? 'Selecciona un archivo PNG o JPEG de hasta 3 MB.' : 'Adjunta el comprobante antes de enviar.';
      render();
      page.querySelector('#checkout-receipt')?.focus();
      return;
    }

    const previousSnapshot = lines.map((l) => ({
      id: l.id,
      nombre: l.producto.nombre,
      cantidad: l.cantidad,
      precio: l.producto.precioVenta,
    }));

    const items = lines.map((l) => ({
      productoId: l.id,
      cantidad: l.cantidad,
      precioEsperado: l.producto.precioVenta,
    }));

    receiptError = "";
    const submittedReceipt = receipt;
    pending = true;
    errorText = "";
    syncNotices = [];
    render();

    try {
      const receiptHash = shop.demo
        ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await submittedReceipt.arrayBuffer())),
          byte => byte.toString(16).padStart(2, '0')).join('')
        : null;
      if (destroyed) return;
      const fingerprint = JSON.stringify(shop.demo ? { items, receiptHash } : items);
      let clave = generateUUID();
      try {
        const saved = JSON.parse(sessionStorage.getItem(CONFIG.ORDER_INTENT_KEY) || 'null');
        if (saved?.fingerprint === fingerprint && typeof saved.clave === 'string') clave = saved.clave;
        sessionStorage.setItem(CONFIG.ORDER_INTENT_KEY, JSON.stringify({ clave, fingerprint }));
      } catch {
        /* El botón permanece deshabilitado durante la solicitud. */
      }

      const order = shop.demo
        ? await ordersApi.createTest(clave, items, submittedReceipt)
        : await ordersApi.create(clave, items);
      if (destroyed) return;

      cartStore.deductPurchased(items);
      clearOrderIntent();
      cartStore.setMessage(
        shop.demo ? "Comprobante recibido. Tu pedido está pendiente de revisión." : "Pedido creado. Revisa las instrucciones y adjunta tu comprobante.",
        { temporary: true },
      );
      navigateTo(`/pedidos/${encodeURIComponent(order.id)}`);
    } catch (e) {
      if (destroyed) return;

      pending = false;

      // Obtener la respuesta real del backend
      const b = e?.error && typeof e.error === "object" ? e.error : {};

      const backendMessage = b.mensaje || b.message || e?.message || "";
      const status = Number(e?.status ?? b.status ?? 0);
      const normalizedMessage = String(backendMessage).toLowerCase();

      // Errores de conflicto: HTTP 409
      if (status === 409) {
        clearOrderIntent();
        if (normalizedMessage.includes("stock insuficiente")) {
          errorText = `${backendMessage} Revisa las cantidades actualizadas antes de volver a intentarlo.`;
        } else if (
          normalizedMessage.includes("cambió el precio") ||
          normalizedMessage.includes("cambio el precio")
        ) {
          errorText = `${backendMessage} Revisa los precios actualizados de tu carrito.`;
        } else if (normalizedMessage.includes("producto no disponible")) {
          errorText = `${backendMessage} Retira ese producto del carrito para continuar.`;
        } else if (normalizedMessage.includes("pedido pendiente")) {
          errorText = `${backendMessage} Revisa la sección “Mis pedidos” antes de crear otro.`;
        } else if (
          backendMessage &&
          !normalizedMessage.includes("los datos ya existen")
        ) {
          errorText = backendMessage;
        } else {
          errorText =
            "El servidor rechazó el registro por una restricción de datos. El pedido no se confirmó. Revisa “Mis pedidos” antes de reintentar; si el problema continúa, contacta con la bodega.";
        }

        await catalogStore.refresh();
        if (destroyed) return;
        syncNotices = cartStore.describeChangesSince(previousSnapshot);

        // Datos incorrectos
      } else if (status === 400 || status === 422) {
        clearOrderIntent();
        errorText =
          backendMessage ||
          "Hay datos del pedido que no son válidos. Revisa tu carrito e inténtalo nuevamente.";
        await catalogStore.refresh();
        if (destroyed) return;
        syncNotices = cartStore.describeChangesSince(previousSnapshot);

        // Sesión no válida
      } else if (status === 401) {
        errorText =
          "Tu sesión no es válida o ha expirado. Inicia sesión nuevamente para confirmar el pedido.";

        // Permisos insuficientes
      } else if (status === 403) {
        errorText =
          backendMessage ||
          "Tu cuenta no tiene permiso para realizar pedidos. Ingresa con una cuenta de cliente.";

        // Recurso no encontrado
      } else if (status === 404) {
        clearOrderIntent();
        errorText =
          "No encontramos uno de los recursos del pedido. Actualiza la tienda y vuelve a intentarlo.";

        // Problemas de conexión
      } else if (status === 0) {
        errorText =
          "No se pudo conectar con el servidor. Comprueba tu conexión y que la tienda esté disponible.";

        // Error interno o pasarela no disponible
      } else if (status >= 500) {
        errorText =
          status === 502 || status === 503 || status === 504
            ? backendMessage ||
              "El servicio no está disponible temporalmente. Intenta nuevamente en unos segundos."
            : shop.demo
              ? "No pudimos confirmar la recepción del comprobante. Revisa “Mis pedidos” antes de volver a enviarlo."
              : "El servidor tuvo un problema al procesar el pedido. No repitas el pago; revisa “Mis pedidos” y vuelve a intentarlo más tarde.";

        // Otros errores
      } else {
        errorText =
          backendMessage ||
          "No se pudo confirmar el pedido. Revisa los datos e inténtalo nuevamente.";
      }

      render();
    }
  }

  function render() {
    clearElement(page);

    page.appendChild(
      el(
        "header",
        { className: "page-heading" },
        el("a", {
          className: "eyebrow",
          href: "/carrito",
          dataset: { nav: "true" },
          text: "← VOLVER AL CARRITO",
        }),
        el("h1", { text: "Revisa tu compra" }),
        el("p", {
          text: "Revisa tus datos, tus productos y la información de recojo.",
        }),
      ),
    );

    if (errorText) {
      const alertBox = el(
        "div",
        { className: "state alert-box", role: "alert" },
        el("p", { text: errorText }),
      );
      if (syncNotices.length) {
        const list = el("ul", { className: "checkout-sync-list" });
        syncNotices.forEach((note) => {
          list.appendChild(el("li", { text: note }));
        });
        alertBox.appendChild(list);
      }
      page.appendChild(alertBox);
    }

    if (catalogStore.loading) {
      page.appendChild(
        el("p", {
          className: "state",
          role: "status",
          text: "Consultando productos…",
        }),
      );
      return;
    }

    if (catalogStore.error) {
      page.appendChild(
        el(
          "div",
          { className: "state", role: "alert" },
          el("p", { text: catalogStore.error }),
          el("button", {
            type: "button",
            className: "button",
            text: "Reintentar",
            onClick: () => catalogStore.refresh(),
          }),
        ),
      );
      return;
    }

    const lines = cartStore.lines;
    if (!lines.length) {
      page.appendChild(
        el(
          "section",
          { className: "state" },
          el("h2", { text: "Tu carrito está vacío" }),
          el("a", {
            className: "button",
            href: "/productos",
            dataset: { nav: "true" },
            text: "Explorar productos",
          }),
          " · ",
          el("a", {
            href: "/pedidos",
            dataset: { nav: "true" },
            text: "Mis pedidos",
          }),
        ),
      );
      return;
    }

    const user = authStore.user;
    const contactFields = el("dl", { className: "checkout-contact" });
    for (const [label, value] of [
      ["Nombre", user?.nombreCompleto],
      ["Correo electrónico", user?.email],
      ["Teléfono", user?.telefono],
    ]) {
      contactFields.append(
        el(
          "div",
          {},
          el("dt", { text: label }),
          el("dd", { text: value || "No registrado" }),
        ),
      );
    }
    const contact = createCheckoutStep(
      "01",
      "Datos de contacto",
      "Usaremos estos datos para coordinar tu pedido.",
      contactFields,
    );
    const pickup = createCheckoutStep(
      "02",
      "Recojo en tienda",
      "Recoge tu compra cuando te indiquemos que está lista.",
    );

    if (shop) {
      const [address, ...reference] = String(shop.direccion || "").split(
        /\.\s*Referencia:\s*/i,
      );
      const mapLink = createStoreMapLink(shop.mapaUrl);
      mapLink.classList.add("checkout-map-link");
      pickup.append(
        el(
          "div",
          { className: "checkout-address" },
          el("span", {
            className: "checkout-field-label",
            text: "Dirección de la bodega",
          }),
          el("p", { text: address }),
          reference.length
            ? el("p", {
                className: "checkout-reference",
                text: `Referencia: ${reference.join(". Referencia: ")}`,
              })
            : null,
        ),
        el(
          "div",
          { className: "checkout-pickup-footer" },
          el(
            "div",
            {},
            el("span", {
              className: "checkout-field-label",
              text: "Horario de atención",
            }),
            el("p", { text: shop.horario }),
          ),
          mapLink,
        ),
      );
    } else {
      pickup.append(
        el("p", { role: "status", text: "Cargando datos de recojo…" }),
      );
    }

    const payment = createCheckoutStep(
      "03",
      shop?.demo ? "Adjunta tu comprobante" : "Pago",
      shop?.demo ? "Adjunta una imagen para enviar el pedido a revisión." : "Revisa las instrucciones del siguiente paso.",
      shop?.demo ? el("div", { className: "checkout-test-reference" },
        el("div", { className: "payment-instructions" },
          createPaymentQr(),
          el("div", { className: "payment-destination" },
            createPaymentMethods({ test: true }),
            el("span", { className: "checkout-field-label", text: "Titular de la cuenta" }),
            el("strong", { className: "payment-holder", text: shop.titular?.trim() || PAYMENT_INFO.titular }),
            el("span", { className: "checkout-field-label", text: "Importe del pedido" }),
            el("strong", { className: "payment-amount", text: formatMoney(cartStore.total) })
          )
        )
      ) : createPaymentMethods(),
      shop?.demo ? el("div", { className: "receipt-form" },
        el("label", { for: "checkout-receipt", text: "Comprobante (PNG o JPEG, máximo 3 MB)" }),
        el("input", {
          id: "checkout-receipt", type: "file", accept: "image/png,image/jpeg", disabled: pending,
          "aria-invalid": String(Boolean(receiptError)),
          "aria-describedby": receiptError ? "checkout-receipt-error" : "checkout-receipt-name",
          onChange: event => {
            receipt = event.target.files[0] || null;
            if (receiptError && receipt && ['image/png', 'image/jpeg'].includes(receipt.type) && receipt.size <= 3 * 1024 * 1024) {
              receiptError = '';
              event.target.setAttribute('aria-invalid', 'false');
              event.target.setAttribute('aria-describedby', 'checkout-receipt-name');
              page.querySelector('#checkout-receipt-error').hidden = true;
            }
            page.querySelector('#checkout-receipt-name').textContent = receipt?.name || 'Sin imagen seleccionada';
          },
        }),
        el("p", { id: "checkout-receipt-error", className: "field-error", hidden: !receiptError, text: receiptError }),
        el("small", { id: "checkout-receipt-name", role: "status", text: receipt?.name || "Sin imagen seleccionada" }),
      ) : null,
    );

    const leftPanel = el(
      "div",
      { className: "checkout-sections" },
      contact,
      pickup,
      payment,
      el("a", {
        className: "text-button checkout-edit-cart",
        href: "/carrito",
        dataset: { nav: "true" },
        text: "← Modificar mi carrito",
      }),
    );

    const summary = createPurchaseSummary(
      lines.map((line) => ({
        producto: line.producto,
        nombre: line.producto.nombre,
        cantidad: line.cantidad,
        precio: line.producto.precioVenta,
      })),
      cartStore.total,
      "Resumen de tu compra",
      "Total del pedido",
    );

    summary.append(
      el("button", {
        type: "button",
        className: "button button-orange",
        disabled: pending || !shop,
        text: pending ? "Enviando…" : shop?.demo ? "Enviar comprobante y pedido" : "Confirmar pedido",
        onClick: submitOrder,
      }),
      el("p", {
        className: "purchase-next-step",
        text: shop?.demo ? "El stock se reserva al enviar el comprobante." : "Siguiente paso: adjuntar tu comprobante",
      }),
      el(
        "div",
        { className: "checkout-reservation" },
        el("strong", { text: shop?.demo ? "Reserva durante la revisión" : "Tus productos quedan reservados" }),
        el("p", {
          text: shop?.demo ? "Antes de enviar no se crea un pedido ni se reserva inventario. La reserva se mantiene mientras revisamos el comprobante." : "Tienes 10 minutos desde la confirmación para adjuntar el comprobante. Durante la revisión, tu reserva se mantiene.",
        }),
      ),
    );

    page.appendChild(
      el("div", { className: "purchase-layout" }, leftPanel, summary),
    );
  }

  void loadShop();
  const unsubCatalog = catalogStore.subscribe(render);
  const unsubCart = cartStore.subscribe(render);
  const unsubAuth = authStore.subscribe(render);

  return () => {
    destroyed = true;
    unsubCatalog();
    unsubCart();
    unsubAuth();
  };
}
