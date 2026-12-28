/**
 * Parse runtime configuration injected by the Hugo base template.
 * @returns {object}
 */
function loadAppConfig() {
  const configEl = document.getElementById("appConfig");
  if (!configEl) return {};
  try {
    return JSON.parse(configEl.textContent || "{}");
  } catch {
    return {};
  }
}

/**
 * Initialize theme toggling, navigation, filters, about panels, contact form,
 * code copy toolbars, share actions, image fallbacks, testimonials, and chat widget.
 */
function initApp() {
  const config = loadAppConfig();
  const root = document.documentElement;
  const isEn = (root.getAttribute("lang") || "id").toLowerCase().startsWith("en");
  const header = document.querySelector(".site-header");
  const themeToggle = document.getElementById("themeToggle");
  const menuToggle = document.getElementById("menuToggle");
  const navMenu = document.getElementById("navMenu");
  const chatBtn = document.getElementById("btn-chat");

  const siteEmail = config.email || "";
  const siteGithub = config.githubUrl || "";
  const siteInitials = config.initials || "TA";
  const chatConfig = config.chat || {};

  /**
   * Read a key from localStorage safely.
   * @param {string} key
   * @returns {string | null}
   */
  function readStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  /**
   * Write a key-value pair into localStorage safely.
   * @param {string} key
   * @param {string} value
   */
  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      return;
    }
  }

  /**
   * Copy text using execCommand when the Clipboard API is unavailable.
   * @param {string} text
   */
  function fallbackCopy(text) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    if (!ok) throw new Error("copy_failed");
  }

  /**
   * Copy text to the system clipboard.
   * @param {string} text
   * @returns {Promise<void>}
   */
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopy(text);
    }
  }

  /**
   * Replace configured contact placeholders inside reply strings.
   * @param {string} text
   * @returns {string}
   */
  function formatTokens(text) {
    return String(text || "")
      .replaceAll("{email}", siteEmail)
      .replaceAll("{github}", siteGithub);
  }

  const mediaQuery = window.matchMedia
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

  /**
   * Apply the specified color theme and update toggle button attributes.
   * @param {string} theme
   */
  function applyTheme(theme) {
    const validTheme = theme === "dark" ? "dark" : "light";
    root.setAttribute("data-theme", validTheme);
    root.classList.toggle("dark", validTheme === "dark");

    if (!themeToggle) return;
    const isDark = validTheme === "dark";
    const label = isDark
      ? config.themeLightLabel || "Switch to light mode"
      : config.themeDarkLabel || "Switch to dark mode";
    themeToggle.setAttribute("aria-label", label);
    themeToggle.setAttribute("aria-pressed", String(isDark));
    themeToggle.setAttribute("title", label);
  }

  const savedTheme = readStorage("theme");
  const initialTheme =
    savedTheme === "dark" || savedTheme === "light"
      ? savedTheme
      : root.getAttribute("data-theme") || (mediaQuery?.matches ? "dark" : "light");

  applyTheme(initialTheme);

  themeToggle?.addEventListener("click", () => {
    const nextTheme = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    writeStorage("theme", nextTheme);
  });

  if (mediaQuery && mediaQuery.addEventListener) {
    mediaQuery.addEventListener("change", (event) => {
      if (!readStorage("theme")) {
        applyTheme(event.matches ? "dark" : "light");
      }
    });
  }

  /**
   * Toggle the responsive mobile navigation menu.
   * @param {boolean} isOpen
   */
  function setMenuOpen(isOpen) {
    if (!navMenu || !menuToggle) return;
    navMenu.classList.toggle("is-open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  }

  menuToggle?.addEventListener("click", () => {
    const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
    setMenuOpen(!isExpanded);
  });

  navMenu?.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => setMenuOpen(false));
  });

  document.addEventListener("click", (event) => {
    if (!navMenu?.classList.contains("is-open")) return;
    if (header && !header.contains(event.target)) {
      setMenuOpen(false);
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 768 && navMenu?.classList.contains("is-open")) {
      setMenuOpen(false);
    }
  });

  const tabButtons = document.querySelectorAll(".hero-tabs .tab-btn");
  const tabPanels = document.querySelectorAll(".hero-content .tab-panel");

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("aria-controls");

      tabButtons.forEach((item) => {
        const isSelected = item === btn;
        item.classList.toggle("is-active", isSelected);
        item.setAttribute("aria-selected", String(isSelected));
      });

      tabPanels.forEach((panel) => {
        const isTarget = panel.id === targetId;
        panel.hidden = !isTarget;
        panel.classList.toggle("is-active", isTarget);
      });
    });
  });

  document.querySelectorAll("[data-filter-scope]").forEach((toolbar) => {
    const scope = toolbar.dataset.filterScope;
    const searchInput = toolbar.querySelector("[data-search-input]");
    const filterButtons = toolbar.querySelectorAll(".filter-btn[data-filter]");
    const items = document.querySelectorAll(`[data-filter-item="${scope}"]`);
    const emptyState = document.querySelector(`[data-empty-state="${scope}"]`);
    let activeFilter = "all";

    /**
     * Filter visible cards based on active category button and search input.
     */
    function updateList() {
      const query = (searchInput?.value || "").trim().toLowerCase();
      let visibleCount = 0;

      items.forEach((item) => {
        const category = item.dataset.category || "";
        const matchCategory = activeFilter === "all" || category === activeFilter;
        const matchSearch = !query || item.textContent.toLowerCase().includes(query);
        const shouldShow = matchCategory && matchSearch;

        item.classList.toggle("is-hidden", !shouldShow);
        if (shouldShow) visibleCount += 1;
      });

      if (emptyState) {
        emptyState.classList.toggle("is-hidden", visibleCount > 0);
      }
    }

    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilter = btn.dataset.filter || "all";
        filterButtons.forEach((item) => item.classList.toggle("is-active", item === btn));
        updateList();
      });
    });

    searchInput?.addEventListener("input", updateList);
  });

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      const searchInput = document.querySelector("[data-search-input]");
      if (!searchInput) return;
      event.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  });

  document.querySelectorAll("[data-copy-email]").forEach((btn) => {
    const labelEl = btn.querySelector("[data-copy-label]");
    const defaultLabel = labelEl?.textContent || config.copyEmailLabel || "";

    btn.addEventListener("click", async () => {
      const email = btn.getAttribute("data-copy-email") || siteEmail;
      try {
        await copyText(email);
        if (labelEl) {
          labelEl.textContent = config.copyEmailDone || defaultLabel;
          setTimeout(() => {
            labelEl.textContent = defaultLabel;
          }, 2000);
        }
      } catch {
        if (labelEl) {
          labelEl.textContent = config.copyEmailFail || defaultLabel;
          setTimeout(() => {
            labelEl.textContent = defaultLabel;
          }, 2000);
        }
      }
    });
  });

  /**
   * Toggle review and contact panels positioned below the About CTA section.
   */
  function initAboutPanels() {
    const panels = {
      "tulis-ulasan": {
        panel: document.getElementById("tulis-ulasan"),
        trigger: document.getElementById("reviewTrigger"),
      },
      "form-kontak": {
        panel: document.getElementById("form-kontak"),
        trigger: document.getElementById("contactTrigger"),
      },
    };

    const available = Object.values(panels).filter((item) => item.panel && item.trigger);
    if (!available.length) return;

    /**
     * Open one target panel and close the other.
     * @param {string} targetId
     * @param {boolean} open
     * @param {boolean} shouldScroll
     */
    function setOpen(targetId, open, shouldScroll = true) {
      Object.entries(panels).forEach(([id, item]) => {
        if (!item.panel || !item.trigger) return;
        const active = open && id === targetId;
        item.panel.classList.toggle("is-hidden", !active);
        item.panel.setAttribute("aria-hidden", String(!active));
        item.trigger.setAttribute("aria-expanded", String(active));

        if (active && shouldScroll) {
          item.panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
          const firstInput = item.panel.querySelector("input:not(.hp-field), textarea");
          if (firstInput) {
            window.setTimeout(() => firstInput.focus({ preventScroll: true }), 180);
          }
        }
      });
    }

    Object.entries(panels).forEach(([id, item]) => {
      if (!item.panel || !item.trigger) return;
      item.trigger.addEventListener("click", () => {
        const isCurrentlyHidden = item.panel.classList.contains("is-hidden");
        setOpen(id, isCurrentlyHidden, true);
      });
    });

    document.querySelectorAll("[data-panel-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-panel-close");
        if (id) setOpen(id, false, false);
      });
    });

    /**
     * Open the matching panel when navigated via URL hash.
     */
    function openFromHash() {
      const hashId = window.location.hash.replace(/^#/, "");
      if (
        Object.prototype.hasOwnProperty.call(panels, hashId) &&
        panels[hashId].panel &&
        panels[hashId].trigger
      ) {
        setOpen(hashId, true, true);
      }
    }

    openFromHash();
    window.addEventListener("hashchange", openFromHash);
  }

  /**
   * Bind validation, character counter, and submission for the inline About contact form.
   */
  function initAboutContactForm() {
    const form = document.getElementById("aboutContactForm");
    if (!form) return;

    const endpoint = (form.dataset.contactEndpoint || "").trim();
    const statusEl = form.querySelector("[data-contact-status]");
    const submitBtn = form.querySelector("[data-contact-submit]");
    const counterEl = form.querySelector("[data-contact-count]");
    const msgInput = form.querySelector('textarea[name="message"]');
    let isSubmitting = false;

    /**
     * Display a validation or submission feedback banner inside the contact form.
     * @param {string} text
     * @param {"success" | "error"} kind
     */
    function setStatus(text, kind) {
      if (!statusEl) return;
      statusEl.textContent = text;
      statusEl.classList.remove("is-hidden", "is-error", "is-success");
      if (kind) statusEl.classList.add(kind === "error" ? "is-error" : "is-success");
    }

    msgInput?.addEventListener("input", () => {
      if (counterEl) counterEl.textContent = String(msgInput.value.length);
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (isSubmitting) return;

      if (!endpoint) {
        setStatus(
          isEn ? "Contact endpoint is not configured." : "Endpoint kontak belum dikonfigurasi.",
          "error"
        );
        return;
      }

      const data = new FormData(form);
      const name = String(data.get("name") || "").trim();
      const email = String(data.get("email") || "").trim();
      const subject = String(data.get("subject") || "").trim();
      const message = String(data.get("message") || "").trim();
      const website = String(data.get("website") || "").trim();

      if (!name || !email || !message) {
        setStatus(
          isEn ? "Please fill in name, email, and message." : "Nama, email, dan pesan wajib diisi.",
          "error"
        );
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setStatus(
          isEn ? "Please enter a valid email address." : "Format email tidak valid.",
          "error"
        );
        return;
      }

      const defaultBtnLabel = submitBtn ? submitBtn.textContent : "";
      isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = isEn ? "Sending..." : "Mengirim...";
      }

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            email,
            subject,
            message,
            website,
            lang: form.dataset.lang || root.getAttribute("lang") || "id",
            page: form.dataset.page || window.location.pathname,
          }),
        });
        const payload = await res.json().catch(() => ({}));

        if (!res.ok || !payload.ok) {
          const msg =
            res.status === 429
              ? isEn
                ? "Too many requests. Please try again in a few minutes."
                : "Terlalu banyak permintaan. Coba lagi beberapa menit lagi."
              : payload.error === "invalid_email"
                ? isEn
                  ? "Invalid email address."
                  : "Format email tidak valid."
                : isEn
                  ? "Failed to send message. Please try again later."
                  : "Gagal mengirim pesan. Coba lagi beberapa saat lagi.";
          setStatus(msg, "error");
          return;
        }

        form.reset();
        if (counterEl) counterEl.textContent = "0";
        setStatus(
          isEn
            ? "Message sent! I will reply soon."
            : "Terima kasih! Pesanmu berhasil terkirim.",
          "success"
        );
      } catch {
        setStatus(
          isEn
            ? "Network error while sending message."
            : "Terjadi gangguan jaringan saat mengirim pesan.",
          "error"
        );
      } finally {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = defaultBtnLabel;
        }
      }
    });
  }

  /**
   * Inject language label and copy button toolbars into Hugo Chroma code blocks.
   */
  function initCodeCopyButtons() {
    const blocks = document.querySelectorAll(".highlight, pre");
    blocks.forEach((node) => {
      if (node.tagName === "PRE" && node.closest(".highlight")) return;
      if (node.dataset.copyReady === "true") return;

      const pre =
        node.tagName === "PRE"
          ? node
          : node.querySelector(".lntd:last-child pre") || node.querySelector("pre");
      if (!pre) return;

      const code = pre.querySelector("code") || pre;

      /**
       * Read raw code content without Chroma inline line-number spans.
       * @returns {string}
       */
      function getCopySource() {
        if (!code.querySelector(".ln")) {
          return code.textContent || "";
        }
        const clone = code.cloneNode(true);
        clone.querySelectorAll(".ln").forEach((el) => el.remove());
        return clone.textContent || "";
      }

      if (!getCopySource().trim()) return;

      let container = node;
      if (node.tagName === "PRE") {
        container = document.createElement("div");
        container.className = "code-block-wrap";
        pre.parentNode.insertBefore(container, pre);
        container.appendChild(pre);
      }

      container.dataset.copyReady = "true";
      node.dataset.copyReady = "true";

      const langFromAttr = code.getAttribute("data-lang") || "";
      const langFromClass = (/language-([a-z0-9_+-]+)/i.exec(code.className) || [])[1] || "";
      const langLabel = (langFromAttr || langFromClass).trim();

      const bar = document.createElement("div");
      bar.className = "code-block-bar";

      const langSpan = document.createElement("span");
      langSpan.className = "code-lang-badge";
      langSpan.textContent = langLabel || "code";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-copy-btn";
      btn.setAttribute("aria-label", isEn ? "Copy code" : "Salin kode");
      btn.textContent = isEn ? "Copy" : "Salin";

      let timer = null;
      btn.addEventListener("click", async () => {
        try {
          await copyText(getCopySource().replace(/\n$/, ""));
          btn.classList.add("is-copied");
          btn.textContent = isEn ? "Copied" : "Tersalin";
        } catch {
          btn.textContent = isEn ? "Failed" : "Gagal";
        }
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          btn.classList.remove("is-copied");
          btn.textContent = isEn ? "Copy" : "Salin";
        }, 1800);
      });

      bar.append(langSpan, btn);
      container.insertBefore(bar, container.firstChild);
    });
  }

  /**
   * Bind native Web Share API with a social share popover fallback for Blog Detail pages.
   */
  function initShareButtons() {
    const wraps = document.querySelectorAll("[data-share-wrap]");
    if (!wraps.length) return;

    /**
     * Close all open share popovers on the page.
     */
    function closeAll() {
      wraps.forEach((wrap) => {
        const menu = wrap.querySelector("[data-share-menu]");
        const trigger = wrap.querySelector("[data-share-trigger]");
        if (menu) menu.classList.add("is-hidden");
        if (trigger) trigger.setAttribute("aria-expanded", "false");
      });
    }

    wraps.forEach((wrap) => {
      const trigger = wrap.querySelector("[data-share-trigger]");
      const menu = wrap.querySelector("[data-share-menu]");
      if (!trigger || !menu) return;

      const title = trigger.dataset.shareTitle || document.title;
      const text = trigger.dataset.shareText || "";
      const url = trigger.dataset.shareUrl || window.location.href;
      const fullText = text ? `${title} — ${text}\n${url}` : `${title}\n${url}`;

      const targets = {
        whatsapp: `https://wa.me/?text=${encodeURIComponent(fullText)}`,
        telegram: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
        x: `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
        linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
        email: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text ? `${text}\n\n` : ""}${url}`)}`,
      };

      Object.entries(targets).forEach(([key, href]) => {
        const link = menu.querySelector(`[data-share-target="${key}"]`);
        if (link) link.setAttribute("href", href);
      });

      trigger.addEventListener("click", async (event) => {
        event.stopPropagation();

        if (typeof navigator.share === "function") {
          try {
            await navigator.share({ title, text, url });
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }

        const willOpen = menu.classList.contains("is-hidden");
        closeAll();
        if (willOpen) {
          menu.classList.remove("is-hidden");
          trigger.setAttribute("aria-expanded", "true");
        }
      });

      const copyBtn = menu.querySelector("[data-share-copy]");
      if (copyBtn) {
        const defaultLabel = copyBtn.textContent;
        copyBtn.addEventListener("click", async () => {
          try {
            await copyText(url);
            copyBtn.textContent = isEn ? "Link copied!" : "Tautan tersalin!";
          } catch {
            copyBtn.textContent = isEn ? "Copy failed" : "Gagal menyalin";
          }
          window.setTimeout(() => {
            copyBtn.textContent = defaultLabel;
            closeAll();
          }, 1200);
        });
      }
    });

    document.addEventListener("click", (event) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-share-wrap]")) {
        closeAll();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeAll();
    });
  }

  /**
   * Hide a broken image and activate the parent container fallback state.
   * @param {HTMLImageElement} img
   */
  function applyImageFallback(img) {
    img.style.display = "none";
    img.parentElement?.classList.add("img-fallback");
  }

  document.addEventListener(
    "error",
    (event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement) || !img.hasAttribute("data-fallback-img")) {
        return;
      }
      applyImageFallback(img);
    },
    true
  );

  document.querySelectorAll("img[data-fallback-img]").forEach((img) => {
    if (img.complete && img.naturalWidth === 0) {
      applyImageFallback(img);
    }
  });

  /**
   * Format the current local time as HH:MM according to the active document language.
   * @returns {string}
   */
  function getFormattedTime() {
    const docLang = root.getAttribute("lang") || "id";
    return new Date().toLocaleTimeString(docLang === "en" ? "en-US" : "id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  const reviewConfig = config.testimonials || {};
  const reviewEndpoint = (reviewConfig.endpoint || "").trim();
  const reviewStorageKey = reviewConfig.storageKey || "tomsdroid_reviews";

  /**
   * Compute up to two uppercase initials from a reviewer name.
   * @param {string} name
   * @returns {string}
   */
  function getReviewerInitials(name) {
    const words = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return (words[0] || "").slice(0, 2).toUpperCase();
  }

  /**
   * Return a normalized http/https avatar URL or an empty string.
   * @param {string} rawUrl
   * @returns {string}
   */
  function sanitizeAvatarUrl(rawUrl) {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) return "";
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "http:" || parsed.protocol === "https:"
        ? parsed.href
        : "";
    } catch {
      return "";
    }
  }

  /**
   * Build a unique deduplication key for a testimonial entry.
   * @param {string} name
   * @param {string} quote
   * @returns {string}
   */
  function getReviewKey(name, quote) {
    return `${String(name || "").trim().toLowerCase()}|${String(quote || "")
      .trim()
      .toLowerCase()}`;
  }

  /**
   * Load locally cached review submissions from localStorage.
   * @returns {Array<{name: string, role: string, avatar: string, quote: string, pending?: boolean}>}
   */
  function loadLocalReviews() {
    const raw = readStorage(reviewStorageKey);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * Persist local review submissions to localStorage.
   * @param {Array<{name: string, role: string, avatar: string, quote: string, pending?: boolean}>} items
   */
  function saveLocalReviews(items) {
    writeStorage(reviewStorageKey, JSON.stringify(items.slice(0, 30)));
  }

  /**
   * Create a testimonial card DOM element safely without innerHTML.
   * @param {{name: string, role: string, avatar?: string, quote: string}} item
   * @param {number} index
   * @returns {HTMLElement}
   */
  function createTestimonialCard(item, index) {
    const article = document.createElement("article");
    article.className = "card testimonial-card";
    article.setAttribute("data-dynamic-review", "true");

    const quoteEl = document.createElement("p");
    quoteEl.className = "testimonial-quote";
    quoteEl.textContent = `\u201C${item.quote}\u201D`;

    const authorEl = document.createElement("div");
    authorEl.className = "testimonial-author";

    const color = index % 2 === 0 ? "teal" : "blue";
    const initials = getReviewerInitials(item.name);
    const avatarUrl = sanitizeAvatarUrl(item.avatar || "");

    const avatarWrap = document.createElement("div");
    if (avatarUrl) {
      avatarWrap.className = `avatar avatar-${color} avatar-photo`;
      avatarWrap.setAttribute("data-fallback", initials);
      const img = document.createElement("img");
      img.src = avatarUrl;
      img.alt = (reviewConfig.avatarAlt || "Avatar {name}").replaceAll(
        "{name}",
        item.name
      );
      img.loading = "lazy";
      img.setAttribute("data-fallback-img", "");
      avatarWrap.appendChild(img);
    } else {
      avatarWrap.className = `avatar avatar-${color}`;
      avatarWrap.setAttribute("aria-hidden", "true");
      avatarWrap.textContent = initials;
    }

    const metaEl = document.createElement("div");
    const nameEl = document.createElement("div");
    nameEl.className = "author-name";
    nameEl.textContent = item.name;

    const roleEl = document.createElement("div");
    roleEl.className = "author-role";
    roleEl.textContent = item.role;

    metaEl.appendChild(nameEl);
    metaEl.appendChild(roleEl);
    authorEl.appendChild(avatarWrap);
    authorEl.appendChild(metaEl);
    article.appendChild(quoteEl);
    article.appendChild(authorEl);
    return article;
  }

  /**
   * Render dynamic reviews into all testimonial grids while avoiding duplicates.
   * @param {Array<{name: string, role: string, avatar?: string, quote: string}>} dynamicItems
   */
  function renderDynamicReviews(dynamicItems) {
    const containers = document.querySelectorAll("[data-testimonials-list]");
    containers.forEach((container) => {
      container.querySelectorAll("[data-dynamic-review]").forEach((node) => node.remove());

      const staticCards = Array.from(container.querySelectorAll(".testimonial-card"));
      const existingKeys = new Set(
        staticCards.map((card) => {
          const name = card.querySelector(".author-name")?.textContent || "";
          const quote = (card.querySelector(".testimonial-quote")?.textContent || "")
            .trim()
            .replace(/^[\u201C"]|[\u201D"]$/g, "")
            .trim();
          return getReviewKey(name, quote);
        })
      );

      const seen = new Set(existingKeys);
      const uniqueNew = [];
      dynamicItems.forEach((item) => {
        if (!item || !item.name || !item.quote) return;
        const key = getReviewKey(item.name, item.quote);
        if (seen.has(key)) return;
        seen.add(key);
        uniqueNew.push(item);
      });

      const fragment = document.createDocumentFragment();
      uniqueNew.forEach((item, idx) => {
        fragment.appendChild(createTestimonialCard(item, idx));
      });
      container.prepend(fragment);

      const limit = Number(container.dataset.limit || 0);
      if (limit > 0) {
        const allCards = Array.from(container.querySelectorAll(".testimonial-card"));
        allCards.forEach((card, idx) => {
          card.classList.toggle("is-hidden", idx >= limit);
        });
      }
    });
  }

  /**
   * Fetch remote approved testimonials, merge pending local items, and bind form submission.
   * @returns {Promise<void>}
   */
  async function initTestimonials() {
    const containers = document.querySelectorAll("[data-testimonials-list]");
    const form = document.getElementById("testimonialForm");
    if (containers.length === 0 && !form) return;

    let remoteItems = [];
    let fetchedRemote = false;
    const localItems = loadLocalReviews();

    if (reviewEndpoint) {
      try {
        const response = await fetch(reviewEndpoint, { cache: "no-store" });
        if (response.ok) {
          const payload = await response.json();
          if (Array.isArray(payload.items)) {
            remoteItems = payload.items;
            fetchedRemote = true;
          }
        }
      } catch {
        remoteItems = [];
      }

      const pendingLocal = localItems.filter((item) => item.pending);
      if (fetchedRemote) {
        const remoteKeys = new Set(
          remoteItems.map((item) => getReviewKey(item.name, item.quote))
        );
        const remainingPending = pendingLocal.filter(
          (item) => !remoteKeys.has(getReviewKey(item.name, item.quote))
        );
        if (remainingPending.length !== localItems.length) {
          saveLocalReviews(remainingPending);
        }
        renderDynamicReviews([...remainingPending, ...remoteItems]);
      } else {
        renderDynamicReviews(pendingLocal);
      }
    } else {
      renderDynamicReviews(localItems);
    }

    if (!form) return;
    const statusEl = form.querySelector("[data-review-status]");
    const submitBtn = form.querySelector("[data-review-submit]");
    const quoteInput = form.querySelector('textarea[name="quote"]');
    const countEl = form.querySelector("[data-review-count]");
    let isSubmitting = false;

    /**
     * Display a validation or submission feedback banner inside the form.
     * @param {string} message
     * @param {"success" | "error"} type
     */
    function setStatus(message, type) {
      if (!statusEl) return;
      statusEl.textContent = message;
      statusEl.classList.remove("is-hidden", "is-success", "is-error");
      statusEl.classList.add(type === "error" ? "is-error" : "is-success");
    }

    quoteInput?.addEventListener("input", () => {
      if (countEl) countEl.textContent = String(quoteInput.value.length);
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (isSubmitting) return;

      const formData = new FormData(form);
      if (String(formData.get("website") || "").trim()) return;

      const name = String(formData.get("name") || "").trim();
      const role = String(formData.get("role") || "").trim();
      const rawAvatar = String(formData.get("avatar") || "").trim();
      const quote = String(formData.get("quote") || "").trim();

      if (!name || !role || !quote) {
        setStatus(reviewConfig.errorRequired || "Required fields missing.", "error");
        return;
      }

      const avatar = rawAvatar ? sanitizeAvatarUrl(rawAvatar) : "";
      if (rawAvatar && !avatar) {
        setStatus(reviewConfig.errorAvatar || "Invalid avatar URL.", "error");
        return;
      }

      const entry = { name, role, avatar, quote };
      isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = reviewConfig.submittingLabel || "Submitting...";
      }

      try {
        if (reviewEndpoint) {
          const response = await fetch(reviewEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(entry),
          });
          if (!response.ok) throw new Error("request_failed");
          const result = await response.json();
          if (!result.ok) throw new Error(result.error || "submit_failed");

          if (result.approved === false) {
            const updatedLocal = [{ ...entry, pending: true }, ...loadLocalReviews()];
            saveLocalReviews(updatedLocal);
            renderDynamicReviews([
              ...updatedLocal.filter((item) => item.pending),
              ...remoteItems,
            ]);
            setStatus(reviewConfig.successPending || "Saved for approval.", "success");
          } else {
            remoteItems = [result.item || entry, ...remoteItems];
            renderDynamicReviews(remoteItems);
            setStatus(reviewConfig.successRemote || "Review published.", "success");
          }
        } else {
          const updatedLocal = [entry, ...loadLocalReviews()];
          saveLocalReviews(updatedLocal);
          renderDynamicReviews(updatedLocal);
          setStatus(reviewConfig.successLocal || "Review saved locally.", "success");
        }

        form.reset();
        if (countEl) countEl.textContent = "0";
      } catch {
        setStatus(reviewConfig.errorNetwork || "Failed to submit review.", "error");
      } finally {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = reviewConfig.submitLabel || "Submit Review";
        }
      }
    });
  }

  const storageKey = chatConfig.storageKey || "chat_history";
  const maxMessages = Number(chatConfig.maxMessages) || 40;
  const welcomeMessage = formatTokens(chatConfig.welcomeMessage || "");
  const defaultReply = formatTokens(chatConfig.defaultReply || "");
  const quickReplies = Array.isArray(chatConfig.quickReplies)
    ? chatConfig.quickReplies
    : [];
  const replyRules = Array.isArray(chatConfig.replies) ? chatConfig.replies : [];

  /**
   * Load chat messages from localStorage.
   * @returns {Array<{id?: string, ts?: number, role: string, text: string, time: string}>}
   */
  function loadChatHistory() {
    const raw = readStorage(storageKey);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * Persist trimmed chat messages to localStorage.
   * @param {Array<{id?: string, ts?: number, role: string, text: string, time: string}>} messages
   */
  function saveChatHistory(messages) {
    writeStorage(storageKey, JSON.stringify(messages.slice(-maxMessages)));
  }

  /**
   * Generate a configured reply matching visitor input keywords.
   * @param {string} input
   * @returns {string}
   */
  function buildLocalReply(input) {
    const text = input.toLowerCase();
    for (const rule of replyRules) {
      const keywords = Array.isArray(rule.keywords) ? rule.keywords : [];
      if (keywords.some((kw) => text.includes(String(kw).toLowerCase()))) {
        return formatTokens(rule.text);
      }
    }
    return defaultReply;
  }

  /**
   * Generate a random chat session identifier matching backend validation rules.
   * @returns {string}
   */
  function generateSessionId() {
    return window.crypto && window.crypto.randomUUID
      ? window.crypto.randomUUID().replaceAll("-", "")
      : `sid_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  }

  /**
   * Load or initialize a persistent chat session identifier for backend sync.
   * @returns {string}
   */
  function getOrCreateChatSessionId() {
    const key = `${storageKey}_sid`;
    const existing = readStorage(key);
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated = generateSessionId();
    writeStorage(key, generated);
    return generated;
  }

  /**
   * Mount the chat widget drawer and sync messages with the Supabase/Telegram backend.
   */
  function initChatWidget() {
    if (!chatBtn || document.getElementById("chatWidget")) return;

    const chatEndpoint = (chatConfig.endpoint || "").trim().replace(/\/+$/, "");
    let sessionId = getOrCreateChatSessionId();
    let pollTimer = null;

    const widget = document.createElement("aside");
    widget.id = "chatWidget";
    widget.className = "chat-widget";
    widget.setAttribute("role", "dialog");
    widget.setAttribute("aria-label", chatConfig.ariaLabel || "Chat");
    widget.setAttribute("aria-hidden", "true");

    widget.innerHTML = `
      <div class="chat-header">
        <div class="chat-profile">
          <div class="chat-avatar" aria-hidden="true"></div>
          <div class="chat-title-wrap">
            <div class="chat-title"></div>
            <div class="chat-subtitle"></div>
          </div>
        </div>
        <div class="chat-header-actions">
          <button type="button" class="chat-icon-btn" id="chatClearBtn">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z" />
              <path d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z" />
            </svg>
          </button>
          <button type="button" class="chat-icon-btn" id="chatCloseBtn">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.146 2.854a.5.5 0 1 1 .708-.708L8 7.293l5.146-5.147a.5.5 0 0 1 .708.708L8.707 8l5.147 5.146a.5.5 0 0 1-.708.708L8 8.707l-5.146 5.147a.5.5 0 0 1-.708-.708L7.293 8z" />
            </svg>
          </button>
        </div>
      </div>
      <div class="chat-messages" id="chatMessages" aria-live="polite"></div>
      <div class="chat-quick-replies" id="chatQuickReplies"></div>
      <form class="chat-form" id="chatForm" autocomplete="off">
        <input type="text" class="chat-input" id="chatInput" maxlength="500" />
        <button type="submit" class="chat-send-btn">
          <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M15.854.146a.5.5 0 0 1 .11.54l-5.819 14.547a.75.75 0 0 1-1.329.124l-3.178-4.995L.643 7.184a.75.75 0 0 1 .124-1.33L15.314.037a.5.5 0 0 1 .54.11ZM6.636 10.07l2.761 4.338L14.13 2.576zm6.787-8.201L1.591 6.602l4.339 2.76z" />
          </svg>
        </button>
      </form>
    `;
    document.body.appendChild(widget);

    widget.querySelector(".chat-avatar").textContent = siteInitials;
    widget.querySelector(".chat-title").textContent = chatConfig.title || "";
    widget.querySelector(".chat-subtitle").textContent = chatConfig.subtitle || "";

    const clearBtn = widget.querySelector("#chatClearBtn");
    const closeBtn = widget.querySelector("#chatCloseBtn");
    const inputEl = widget.querySelector("#chatInput");
    const sendBtn = widget.querySelector(".chat-send-btn");

    clearBtn.setAttribute("aria-label", chatConfig.clearLabel || "Clear");
    clearBtn.setAttribute("title", chatConfig.clearLabel || "Clear");
    closeBtn.setAttribute("aria-label", chatConfig.closeLabel || "Close");
    closeBtn.setAttribute("title", chatConfig.closeLabel || "Close");
    inputEl.setAttribute("placeholder", chatConfig.placeholder || "");
    inputEl.setAttribute("aria-label", chatConfig.placeholder || "Message");
    sendBtn.setAttribute("aria-label", chatConfig.sendLabel || "Send");
    sendBtn.setAttribute("title", chatConfig.sendLabel || "Send");

    const chatFab = document.createElement("button");
    chatFab.type = "button";
    chatFab.id = "chatFab";
    chatFab.className = "chat-fab";
    chatFab.setAttribute("aria-label", chatConfig.openLabel || "Chat");
    chatFab.setAttribute("aria-controls", "chatWidget");
    chatFab.setAttribute("aria-expanded", "false");
    chatFab.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M14 1a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4.414A2 2 0 0 0 3 11.586l-2 2V2a1 1 0 0 1 1-1zM2 0a2 2 0 0 0-2 2v12.793a.5.5 0 0 0 .854.353l2.853-2.853A1 1 0 0 1 4.414 12H14a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2z" />
        <path d="M5 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0m4 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0m4 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0" />
      </svg>
    `;
    document.body.appendChild(chatFab);

    const messagesEl = widget.querySelector("#chatMessages");
    const quickRepliesEl = widget.querySelector("#chatQuickReplies");
    const formEl = widget.querySelector("#chatForm");

    let messages = loadChatHistory();
    let isReplying = false;

    if (messages.length === 0 && welcomeMessage) {
      messages = [{ role: "bot", text: welcomeMessage, time: getFormattedTime() }];
      saveChatHistory(messages);
    }

    /**
     * Scroll the message list to the latest entry.
     */
    function scrollToBottom() {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    /**
     * Build a DOM node for a single chat message entry.
     * @param {{role: string, text: string, time?: string}} msg
     * @returns {HTMLDivElement}
     */
    function renderMessageNode(msg) {
      const wrapper = document.createElement("div");
      const visualRole = msg.role === "user" ? "user" : "bot";
      wrapper.className = `chat-msg chat-msg-${visualRole}`;
      if (msg.role === "admin") {
        wrapper.classList.add("chat-msg-admin");
      }

      const bubble = document.createElement("div");
      bubble.className = "chat-bubble";
      bubble.textContent = msg.text;

      const time = document.createElement("span");
      time.className = "chat-time";
      time.textContent = msg.time || "";

      wrapper.appendChild(bubble);
      wrapper.appendChild(time);
      return wrapper;
    }

    /**
     * Render all stored chat messages into the scroll container.
     */
    function renderAllMessages() {
      messagesEl.textContent = "";
      messages.forEach((msg) => messagesEl.appendChild(renderMessageNode(msg)));
      scrollToBottom();
    }

    /**
     * Append and persist a chat message with optional remote sync metadata.
     * @param {string} role
     * @param {string} text
     * @param {{id?: string, ts?: number, time?: string}} meta
     */
    function addMessage(role, text, meta = {}) {
      if (meta.id && messages.some((item) => item.id === meta.id)) {
        return;
      }
      const msg = {
        id: meta.id,
        ts: meta.ts,
        role,
        text,
        time: meta.time || getFormattedTime(),
      };
      messages.push(msg);
      saveChatHistory(messages);
      messagesEl.appendChild(renderMessageNode(msg));
      scrollToBottom();
    }

    /**
     * Create a typing indicator element.
     * @returns {HTMLDivElement}
     */
    function createTypingIndicator() {
      const typing = document.createElement("div");
      typing.className = "chat-typing";
      typing.setAttribute("aria-label", chatConfig.typingLabel || "Typing");
      typing.innerHTML = "<span></span><span></span><span></span>";
      return typing;
    }

    /**
     * Format a Unix timestamp in seconds into HH:MM matching the document language.
     * @param {number} tsSeconds
     * @returns {string}
     */
    function formatTimestamp(tsSeconds) {
      const docLang = root.getAttribute("lang") || "id";
      return new Date(tsSeconds * 1000).toLocaleTimeString(
        docLang === "en" ? "en-US" : "id-ID",
        { hour: "2-digit", minute: "2-digit" }
      );
    }

    /**
     * Poll the backend for new Telegram admin replies in the current session.
     * @returns {Promise<void>}
     */
    async function syncAdminReplies() {
      if (!chatEndpoint || document.hidden || !widget.classList.contains("is-open")) {
        return;
      }
      const since = messages
        .filter((item) => item.role === "admin")
        .reduce((max, item) => Math.max(max, Number(item.ts || 0)), 0);

      try {
        const response = await fetch(
          `${chatEndpoint}/${encodeURIComponent(sessionId)}?since=${encodeURIComponent(String(since))}`,
          { cache: "no-store" }
        );
        if (!response.ok) return;
        const payload = await response.json();
        if (!Array.isArray(payload.items)) return;

        payload.items.forEach((item) => {
          if (item.role !== "admin" || !item.text) return;
          addMessage("admin", item.text, {
            id: item.id,
            ts: Number(item.ts || 0),
            time: item.ts ? formatTimestamp(Number(item.ts)) : getFormattedTime(),
          });
        });
      } catch {
        return;
      }
    }

    /**
     * Start polling for admin replies while the chat drawer is visible.
     */
    function startPolling() {
      if (!chatEndpoint || pollTimer !== null) return;
      syncAdminReplies();
      pollTimer = window.setInterval(syncAdminReplies, 4000);
    }

    /**
     * Stop active background polling when the chat drawer closes.
     */
    function stopPolling() {
      if (pollTimer === null) return;
      window.clearInterval(pollTimer);
      pollTimer = null;
    }

    /**
     * Forward a visitor message to the Supabase and Telegram backend.
     * @param {string} text
     * @returns {Promise<boolean>}
     */
    async function forwardToBackend(text) {
      if (!chatEndpoint) return false;
      try {
        const response = await fetch(chatEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            session_id: sessionId,
            message: text,
            lang: root.getAttribute("lang") || "id",
            page: window.location.pathname,
          }),
        });
        return response.ok;
      } catch {
        return false;
      }
    }

    /**
     * Send a visitor message, forward it to Supabase/Telegram, and fall back to local replies.
     * @param {string} rawText
     * @returns {Promise<void>}
     */
    async function handleSend(rawText) {
      const text = rawText.trim();
      if (!text || isReplying) return;

      isReplying = true;
      addMessage("user", text);
      inputEl.value = "";

      const typingEl = createTypingIndicator();
      messagesEl.appendChild(typingEl);
      scrollToBottom();

      const hasAdminReply = messages.some((item) => item.role === "admin");
      const [forwarded] = await Promise.all([
        forwardToBackend(text),
        new Promise((resolve) => setTimeout(resolve, 420)),
      ]);

      typingEl.remove();
      if (!hasAdminReply || !forwarded) {
        const reply = buildLocalReply(text);
        if (reply) addMessage("bot", reply);
      }
      isReplying = false;
    }

    /**
     * Open or close the chat widget drawer.
     * @param {boolean} isOpen
     */
    function setChatOpen(isOpen) {
      widget.classList.toggle("is-open", isOpen);
      widget.setAttribute("aria-hidden", String(!isOpen));

      chatBtn.classList.toggle("is-active", isOpen);
      chatBtn.setAttribute("aria-expanded", String(isOpen));

      chatFab.classList.toggle("is-open", isOpen);
      chatFab.setAttribute("aria-expanded", String(isOpen));

      if (isOpen) {
        setMenuOpen(false);
        scrollToBottom();
        startPolling();
        setTimeout(() => inputEl.focus(), 120);
      } else {
        stopPolling();
      }
    }

    /**
     * Restore keyboard focus to the active chat trigger button.
     */
    function restoreFocus() {
      const target = window.innerWidth <= 768 ? chatFab : chatBtn;
      target.focus();
    }

    document.querySelectorAll("[data-open-chat]").forEach((btn) => {
      btn.addEventListener("click", () => setChatOpen(true));
    });

    quickReplies.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chat-quick-btn";
      btn.textContent = item.label;
      btn.addEventListener("click", () => handleSend(item.text));
      quickRepliesEl.appendChild(btn);
    });

    chatBtn.setAttribute("aria-controls", "chatWidget");
    chatBtn.setAttribute("aria-expanded", "false");

    const toggleChat = () => setChatOpen(!widget.classList.contains("is-open"));
    chatBtn.addEventListener("click", toggleChat);
    chatFab.addEventListener("click", toggleChat);

    closeBtn.addEventListener("click", () => {
      setChatOpen(false);
      restoreFocus();
    });

    clearBtn.addEventListener("click", () => {
      sessionId = generateSessionId();
      writeStorage(`${storageKey}_sid`, sessionId);
      messages = welcomeMessage
        ? [{ role: "bot", text: welcomeMessage, time: getFormattedTime() }]
        : [];
      saveChatHistory(messages);
      renderAllMessages();
    });

    formEl.addEventListener("submit", (event) => {
      event.preventDefault();
      handleSend(inputEl.value);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (widget.classList.contains("is-open")) {
        setChatOpen(false);
        restoreFocus();
      } else if (navMenu?.classList.contains("is-open")) {
        setMenuOpen(false);
        menuToggle?.focus();
      }
    });

    renderAllMessages();
  }

  initAboutPanels();
  initAboutContactForm();
  initCodeCopyButtons();
  initShareButtons();
  initTestimonials();
  initChatWidget();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}