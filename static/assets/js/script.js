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
 * Initialize theme toggling, navigation, filters, share actions, image fallbacks, testimonials, and chat widget.
 */
function initApp() {
  const config = loadAppConfig();
  const root = document.documentElement;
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
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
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

  document.querySelectorAll("[data-share-article]").forEach((btn) => {
    const labelEl = btn.querySelector("[data-share-label]");
    const defaultLabel = labelEl?.textContent || config.shareLabel || "";

    btn.addEventListener("click", async () => {
      const shareData = { title: document.title, url: window.location.href };
      try {
        if (navigator.share) {
          await navigator.share(shareData);
        } else {
          await copyText(window.location.href);
          if (labelEl) {
            labelEl.textContent = config.shareCopied || defaultLabel;
            setTimeout(() => {
              labelEl.textContent = defaultLabel;
            }, 2000);
          }
        }
      } catch {
        return;
      }
    });
  });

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

  initTestimonials();
  initChatWidget();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}