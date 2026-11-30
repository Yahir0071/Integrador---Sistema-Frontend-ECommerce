import { el, clearElement } from "../../shared/dom.js";
import { authStore } from "../../core/auth.store.js";
import { cartStore } from "../../core/cart.store.js";
import { ICONS } from "../../shared/icons.js";
import { navigateTo } from "../../router.js";

/**
 * Componente / Fragmento de Cabecera (HeaderComponent).
 * Encapsula la barra superior (topbar), marca institucional, menú principal,
 * buscador dinámico con SVG, opciones de cuenta y carrito con badge numérico.
 */
export class HeaderComponent {
  constructor() {
    this.container = null;
    this.menuOpen = false;
    this.searchingOpen = false;

    // Elementos del DOM del componente
    this.topbar = null;
    this.mainNav = null;
    this.navHome = null;
    this.navProductos = null;
    this.mobileAccount = null;
    this.desktopAccount = null;
    this.siteSearch = null;
    this.globalSearchInput = null;
    this.mobileSearchBtn = null;
    this.cartBadge = null;
    this.desktopCartText = null;
    this.mobileCartBadge = null;
    this.menuBtn = null;
  }

  mount(target) {
    this.container = target;
    clearElement(this.container);

    this.topbar = el("div", {
      id: "topbar",
      className: "topbar",
      text: "Pide en línea · Recoge en nuestra tienda en Ate",
    });

    const brand = el(
      "a",
      { className: "brand", href: "/", dataset: { nav: "true" } },
      el("strong", { text: "la bodega." }),
      el("span", { text: "CERCA DE TI" }),
    );

    this.navHome = el("a", {
      id: "nav-home",
      href: "/",
      dataset: { nav: "true" },
      text: "Inicio",
    });
    this.navProductos = el("a", {
      id: "nav-productos",
      href: "/productos",
      dataset: { nav: "true" },
      text: "Productos",
    });
    const navCategorias = el("a", {
      id: "nav-categorias",
      href: "/#categorias",
      dataset: { nav: "true" },
      text: "Categorías",
    });
    const navNosotros = el("a", {
      id: "nav-nosotros",
      className: "desktop-link",
      href: "/#nosotros",
      dataset: { nav: "true" },
      text: "Nosotros",
    });
    this.mobileAccount = el("div", {
      id: "mobile-account",
      className: "mobile-account",
    });

    this.mainNav = el(
      "nav",
      {
        id: "main-nav",
        className: "main-nav",
        "aria-label": "Navegación principal",
      },
      this.navHome,
      this.navProductos,
      navCategorias,
      navNosotros,
      this.mobileAccount,
    );

    this.globalSearchInput = el("input", {
      id: "global-search-input",
      type: "search",
      placeholder: "Buscar productos",
      "aria-label": "Buscar en la tienda",
    });

    const searchSubmitBtn = el(
      "button",
      {
        type: "submit",
        className: "search-submit-btn",
        "aria-label": "Buscar",
      },
      ICONS.search(16),
    );

    this.siteSearch = el(
      "form",
      { id: "site-search", className: "site-search", role: "search" },
      this.globalSearchInput,
      searchSubmitBtn,
    );

    this.mobileSearchBtn = el(
      "button",
      {
        id: "mobile-search-btn",
        className: "mobile-search-button",
        type: "button",
        "aria-controls": "site-search",
        "aria-expanded": "false",
      },
      ICONS.search(20),
      el("span", { text: "Buscar" }),
    );

    this.desktopAccount = el("div", {
      id: "desktop-account",
      className: "desktop-account",
    });

    this.cartBadge = el("span", {
      id: "desktop-cart-badge",
      className: "cart-badge-pill",
      text: "0",
    });
    this.desktopCartText = el("span", {
      id: "desktop-cart-text",
      className: "desktop-cart-label",
      text: "Carrito",
    });

    this.mobileCartBadge = el("span", {
      id: "mobile-cart-badge",
      className: "cart-badge-pill mobile-badge",
      text: "0",
    });

    const cartLink = el(
      "a",
      {
        id: "cart-link",
        className: "cart-link",
        href: "/carrito",
        dataset: { nav: "true" },
      },
      ICONS.cart(22),
      this.desktopCartText,
      this.cartBadge,
      this.mobileCartBadge,
    );

    this.menuBtn = el(
      "button",
      {
        id: "menu-btn",
        className: "menu-button",
        type: "button",
        "aria-expanded": "false",
        "aria-label": "Abrir menú",
      },
      ICONS.menu(22),
    );

    const headerInner = el(
      "div",
      { className: "container header-inner" },
      brand,
      this.mainNav,
      this.siteSearch,
      this.mobileSearchBtn,
      this.desktopAccount,
      cartLink,
      this.menuBtn,
    );

    const siteHeader = el("header", { className: "site-header" }, headerInner);

    this.container.append(this.topbar, siteHeader);

    this.bindEvents();
    this.renderAccount();
    this.renderCart();
  }

  bindEvents() {
    this.menuBtn.addEventListener("click", () => this.toggleMenu());
    this.mobileSearchBtn.addEventListener("click", () => this.toggleSearch());

    // Cerrar menú y buscador al presionar Escape y devolver el foco al disparador
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        const wasMenuOpen = this.menuOpen;
        const wasSearchOpen = this.searchingOpen;
        if (!wasMenuOpen && !wasSearchOpen) return;
        this.setMenu(false);
        this.setSearch(false);
        if (wasSearchOpen) {
          this.mobileSearchBtn?.focus();
        } else if (wasMenuOpen) {
          this.menuBtn?.focus();
        }
      }
    });

    // Cerrar menú al seleccionar un enlace de navegación
    this.mainNav.addEventListener("click", (event) => {
      const link = event.target.closest("a");

      if (link) {
        this.setMenu(false);
      }
    });

    // Cerrar los elementos al hacer clic fuera de la cabecera
    document.addEventListener("click", (event) => {
      const target = event.target;

      if (
        target instanceof Element &&
        this.container &&
        !this.container.contains(target)
      ) {
        this.setMenu(false);
        this.setSearch(false);
      }
    });

    this.siteSearch.addEventListener("submit", (event) => {
      event.preventDefault();

      const val = this.globalSearchInput.value.trim();

      this.setSearch(false);
      this.setMenu(false);

      const target = val
        ? `/productos?buscar=${encodeURIComponent(val)}`
        : "/productos";

      navigateTo(target);
    });
  }

  setMenu(open) {
    this.menuOpen = Boolean(open);

    // Si se abre el menú, cerrar el buscador
    if (this.menuOpen) {
      this.setSearch(false);
    }

    this.mainNav.classList.toggle("open", this.menuOpen);
    this.menuBtn.setAttribute("aria-expanded", String(this.menuOpen));
    this.menuBtn.setAttribute(
      "aria-label",
      this.menuOpen ? "Cerrar menú" : "Abrir menú",
    );

    clearElement(this.menuBtn);

    this.menuBtn.appendChild(this.menuOpen ? ICONS.close(22) : ICONS.menu(22));
    this.renderOrderNotices();
  }

  toggleMenu() {
    this.setMenu(!this.menuOpen);
  }

  setSearch(open) {
    this.searchingOpen = Boolean(open);

    // Si se abre el buscador, cerrar el menú
    if (this.searchingOpen) {
      this.setMenu(false);
    }

    this.siteSearch.classList.toggle("expanded", this.searchingOpen);

    this.mobileSearchBtn.setAttribute(
      "aria-expanded",
      String(this.searchingOpen),
    );

    if (this.searchingOpen) {
      this.globalSearchInput.focus();
    }
  }

  toggleSearch() {
    this.setSearch(!this.searchingOpen);
  }

  handleLogout() {
    authStore.logout();
    this.setMenu(false);
    navigateTo("/");
  }

  renderOrderNotices(unread = this.unreadOrders) {
    this.unreadOrders = Boolean(unread);
    const targets = [this.menuBtn, this.desktopAccount?.querySelector('.account-menu > summary'),
      ...[this.mobileAccount, this.desktopAccount].flatMap(account => [...(account?.querySelectorAll('a[href="/pedidos"]') || [])])];
    for (const target of targets) {
      if (!target) continue;
      target.querySelector('.order-unread-dot')?.remove();
      target.querySelector('.order-unread-label')?.remove();
      if (this.unreadOrders) target.append(
        el('span', { className: 'order-unread-dot', 'aria-hidden': 'true' }),
        el('span', { className: 'order-unread-label visually-hidden', text: 'Hay notificaciones sin leer' })
      );
    }
    if (this.menuBtn) {
      this.menuBtn.setAttribute('aria-label', (this.menuOpen ? 'Cerrar menú' : 'Abrir menú') +
        (this.unreadOrders ? '. Hay notificaciones sin leer' : ''));
    }
  }

  renderAccount() {
    if (!this.mobileAccount || !this.desktopAccount) return;

    clearElement(this.mobileAccount);
    clearElement(this.desktopAccount);

    if (authStore.authenticated) {
      const userName = authStore.firstName;

      this.mobileAccount.append(
        el("a", {
          href: "/perfil",
          dataset: { nav: "true" },
          text: "Mi perfil",
          onClick: () => this.setMenu(false),
        }),
        el("a", {
          href: "/pedidos",
          dataset: { nav: "true" },
          text: "Mis pedidos",
          onClick: () => this.setMenu(false),
        }),
        el("span", { text: `Hola, ${userName}` }),
        el("button", {
          type: "button",
          className: "text-button",
          text: "Cerrar sesión",
          onClick: () => this.handleLogout(),
        }),
      );

      this.desktopAccount.append(
        el('details', { className: 'account-menu' },
          el('summary', { className: 'account-user-link' }, ICONS.user(16),
            el('span', { className: 'account-name', text: userName })
          ),
          el('div', { className: 'account-menu-items' },
            ...[['/perfil', 'Mi perfil'], ['/pedidos', 'Mis pedidos']].map(([href, text]) =>
              el('a', { href, text, dataset: { nav: 'true' }, onClick: e => { e.currentTarget.closest('details').open = false; } })
            ),
            el('button', { type: 'button', className: 'account-logout-btn', text: 'Cerrar sesión', onClick: () => this.handleLogout() })
          )
        )
      );
    } else {
      this.mobileAccount.append(
        el("a", {
          href: "/ingresar",
          dataset: { nav: "true" },
          text: "Iniciar sesión",
          onClick: () => this.setMenu(false),
        }),
        el("a", {
          href: "/registro",
          dataset: { nav: "true" },
          text: "Crear mi cuenta",
          onClick: () => this.setMenu(false),
        }),
      );

      this.desktopAccount.appendChild(
        el(
          "a",
          {
            href: "/ingresar",
            dataset: { nav: "true" },
            className: "account-login-link",
          },
          ICONS.user(16),
          el("span", { text: "Ingresar" }),
        ),
      );
    }
    this.renderOrderNotices();
  }

  renderCart() {
    if (!this.cartBadge || !this.mobileCartBadge) return;
    const count = cartStore.count;
    this.cartBadge.textContent = String(count);
    this.mobileCartBadge.textContent = String(count);

    // Animación suave de pulso cuando cambia el conteo
    this.cartBadge.classList.add("pulse");
    setTimeout(() => this.cartBadge.classList.remove("pulse"), 300);
  }

  updateForRoute(pathname) {
    const isHome = pathname === "/";
    if (this.topbar) {
      this.topbar.hidden = !isHome;
    }
    if (this.navHome) {
      this.navHome.classList.toggle("active", isHome);
    }
    if (this.navProductos) {
      this.navProductos.classList.toggle(
        "active",
        pathname.startsWith("/productos"),
      );
    }
    this.setMenu(false);
    this.setSearch(false);
  }
}
