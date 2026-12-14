const TOKEN_KEY = "operis_jwt";
const THEME_KEY = "operis_theme";

// This is the global state of the app. In a more complex app, you might use a state management library like Redux or MobX, but for this small demo, a simple object is enough.

// About the code
// app.js is the main JavaScript file for the Operis web application. It handles user authentication, theme management, API interactions, real-time messaging, and rendering of various views (feed, promotions, companies, profile, contracts, messages). It uses vanilla JavaScript to manage state and DOM updates without relying on external frameworks.
let socket = null;

// The next two functions are used to persist the user's theme preference and JWT auth token in localStorage, so they survive page reloads.
const store = {
  currentUser: null,
  currentUserId: null,
  currentView: "feed",
  selectedProfileId: null,
  activeFilter: "all",
  searchQuery: "",
  activeChatProviderId: null,
  weights: {
    proximity: 40,
    affinity: 35,
    recency: 25,
  },
  followingIds: new Set(),
  likedPostIds: new Set(),
  providers: [],
  services: [],
  promotions: [],
  posts: [],
  contracts: [],
  messages: {},
};

// The next section contains utility functions for toasts, JWT auth, API calls, and Socket.io real-time messaging. These functions handle authentication, token management, API requests, and real-time updates for messages.

/* ==========================================
   1. TOASTS, JWT AUTH, API & SOCKET.IO
   ========================================== */

// The next function shows a toast notification on the screen with a given message and type (info, success, error). It automatically fades out after a few seconds.

function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("toast-fade");
    setTimeout(() => toast.remove(), 250);
  }, 3600);
}

 // The next two functions manage the JWT auth token in localStorage. `getAuthToken` retrieves the token, and `setAuthToken` saves or removes it based on whether a token is provided.

 function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

// The next function resets the app's state when the user logs out or their session expires. It disconnects any active Socket.io connection, clears the auth token, and resets the store to its initial state.

function setAuthToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// The next function resets the app's state when the user logs out or their session expires. It disconnects any active Socket.io connection, clears the auth token, and resets the store to its initial state.

function resetStoreForLogout() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  setAuthToken(null);
  store.currentUser = null;
  store.currentUserId = null;
  store.selectedProfileId = null;
  store.activeChatProviderId = null;
  store.followingIds = new Set();
  store.likedPostIds = new Set();
  store.providers = [];
  store.services = [];
  store.promotions = [];
  store.posts = [];
  store.contracts = [];
  store.messages = {};
}

// The next function makes an API request to the backend, automatically including the JWT auth token in the Authorization header. If the token is missing or expired, it opens the login modal and resets the app state.

async function apiFetch(url, options = {}) {
  const token = getAuthToken();
  if (!token) {
    openAuthModal("login");
    throw new Error("Please sign in first.");
  }

// The next function makes an API request to the backend, automatically including the JWT auth token in the Authorization header. If the token is missing or expired, it opens the login modal and resets the app state.
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
    Authorization: `Bearer ${token}`,
  };

// The next function makes an API request to the backend, automatically including the JWT auth token in the Authorization header. If the token is missing or expired, it opens the login modal and resets the app state.
  const res = await fetch(url, { ...options, headers });

  if (res.status === 401) {
    resetStoreForLogout();
    renderApp();
    openAuthModal("login", "Your session expired. Please sign in again.");
  }

  return res;
}


// The next function shows an error toast based on the API response. It tries to parse the JSON response and extract error details, falling back to a generic message if parsing fails.
async function showApiError(res, fallbackMessage) {
  try {
    const data = await res.json();
    const firstFieldErrors = data.details
      ? Object.entries(data.details)
          .filter(([, msgs]) => Array.isArray(msgs) && msgs.length)
          .map(([field, msgs]) => `${field}: ${msgs[0]}`)
          .join(" · ")
      : "";
    const msg = firstFieldErrors
      ? `${data.error || fallbackMessage} (${firstFieldErrors})`
      : data.error || fallbackMessage;
    showToast(msg, "error");
  } catch {
    showToast(fallbackMessage, "error");
  }
}


// The next function groups messages by partner (the other participant in the conversation). It takes a flat array of messages and organizes them into an object keyed by partner ID, with each value being an array of messages exchanged with that partner.
function groupMessagesByPartner(flatMessages, userId) {
  const grouped = {};
  for (const msg of flatMessages) {
    const partnerId = msg.senderId === userId ? msg.receiverId : msg.senderId;
    if (!grouped[partnerId]) grouped[partnerId] = [];
    grouped[partnerId].push({
      sender: msg.senderId === userId ? "self" : "them",
      text: msg.text,
    });
  }
  return grouped;
}

// The next function fetches the initial data from the backend when the app loads or when the user signs in. It populates the store with the current user, providers, services, promotions, posts, contracts, and messages. It also sets up the selected profile and active chat provider based on the current user.
async function hydrateFromBackend() {
  const res = await apiFetch("/api/bootstrap");
  if (!res.ok) throw new Error(`Bootstrap failed (${res.status})`);
  const data = await res.json();

  store.currentUser = data.currentUser || null;
  store.currentUserId = data.currentUserId || null;

  if (!store.selectedProfileId) {
    store.selectedProfileId = store.currentUserId;
  }

// The next function fetches the initial data from the backend when the app loads or when the user signs in. It populates the store with the current user, providers, services, promotions, posts, contracts, and messages. It also sets up the selected profile and active chat provider based on the current user.
  const previousSelfPhoto = getProvider(store.currentUserId)?.photo || "";

  store.providers = (data.providers || []).map((p) =>
    p.id === store.currentUserId && !p.photo && previousSelfPhoto
      ? { ...p, photo: previousSelfPhoto }
      : p
  );


// The next function fetches the initial data from the backend when the app loads or when the user signs in. It populates the store with the current user, providers, services, promotions, posts, contracts, and messages. It also sets up the selected profile and active chat provider based on the current user.
  if (
    !store.activeChatProviderId ||
    store.activeChatProviderId === store.currentUserId ||
    !getProvider(store.activeChatProviderId)
  ) {
    store.activeChatProviderId =
      store.providers.find((p) => p.id !== store.currentUserId)?.id || null;
  }

// The next function fetches the initial data from the backend when the app loads or when the user signs in. It populates the store with the current user, providers, services, promotions, posts, contracts, and messages. It also sets up the selected profile and active chat provider based on the current user.
  store.followingIds = new Set(data.followingIds || []);
  store.likedPostIds = new Set(data.likedPostIds || []);
  store.messages = groupMessagesByPartner(data.messages || [], store.currentUserId);

  store.services = (data.services || []).map((s) => ({
    ...s,
    hoursAgo: Math.max(0, Math.round((Date.now() - new Date(s.createdAt).getTime()) / 36e5)),
  }));

  store.promotions = (data.promotions || []).map((p) => ({
    ...p,
    expiresAt: new Date(p.expiresAt).toISOString().split("T")[0],
    hoursAgo: Math.max(0, Math.round((Date.now() - new Date(p.createdAt).getTime()) / 36e5)),
  }));

  store.posts = (data.posts || []).map((post) => ({
    ...post,
    photo: post.photoUrl || "",
    link: post.linkUrl || "",
    hoursAgo: Math.max(0, Math.round((Date.now() - new Date(post.createdAt).getTime()) / 36e5)),
  }));

  store.contracts = (data.contracts || []).map((c) => ({
    id: c.id,
    serviceId: c.serviceId,
    clientId: c.clientId,
    providerId: c.providerId,
    clientName: c.client?.name || "Client",
    providerName: c.provider?.name || "Provider",
    serviceTitle: c.service?.title || "Service Request",
    rate: c.rateLabel,
    status: c.status,
    updatedAt: new Date(c.updatedAt).toLocaleString(),
  }));
}

// The next function initializes the Socket.io connection for real-time messaging. It connects to the server using the JWT auth token and listens for new messages. When a new message arrives, it updates the store and re-renders the app if necessary.
function initRealtimeSockets() {
  if (typeof io === "undefined") return;
  if (socket) {
    socket.disconnect();
    socket = null;
  }
// The next function initializes the Socket.io connection for real-time messaging. It connects to the server using the JWT auth token and listens for new messages. When a new message arrives, it updates the store and re-renders the app if necessary.
  const token = getAuthToken();
  if (!token) return;

  socket = io({ auth: { token } });

  socket.on("new_message", (msg) => {
    const partnerId =
      msg.senderId === store.currentUserId ? msg.receiverId : msg.senderId;
    if (!store.messages[partnerId]) store.messages[partnerId] = [];
    store.messages[partnerId].push({
      sender: msg.senderId === store.currentUserId ? "self" : "them",
      text: msg.text,
    });
    if (store.currentView === "messages") {
      renderApp();
    } else if (msg.senderId !== store.currentUserId) {
      const senderName = getProvider(msg.senderId)?.name || "A provider";
      showToast(`New message from ${senderName}`, "info");
    }
  });

  socket.on("connect_error", (err) => {
    console.error("Socket.io connection error:", err.message);
  });
}

// The next function completes the authentication session after a successful login or registration. It saves the JWT token, resets the selected profile and active chat provider, fetches the latest data from the backend, initializes real-time sockets, closes the auth modal, and re-renders the app. If a welcome message is provided, it shows a success toast.
async function completeAuthSession(token, welcomeText) {
  setAuthToken(token);
  store.selectedProfileId = null;
  store.activeChatProviderId = null;
  await hydrateFromBackend();
  initRealtimeSockets();
  const authModal = document.getElementById("auth-modal");
  if (authModal?.open) authModal.close();
  renderApp();
  if (welcomeText) showToast(welcomeText, "success");
}

/* ==========================================
   2. THEME & ALGORITHMIC RANKING ENGINE
   ========================================== */

// The next function applies the selected theme (light or dark) to the app. It updates the document's data-theme attribute, saves the preference in localStorage, and updates the theme toggle button's icon accordingly.
function applyTheme(theme) {
  if (["light", "dark"].includes(theme)) {
    document.documentElement.dataset.theme = theme;
    if (localStorage.getItem(THEME_KEY) !== theme) {
      localStorage.setItem(THEME_KEY, theme);
    }
  }
  // Update the theme toggle button icon
  const toggleBtn = document.getElementById("theme-toggle");
  if (toggleBtn) {
    toggleBtn.textContent = theme === "dark" ? "☀️" : "🌙";
  }
}
// The next function initializes the theme when the app loads. It retrieves the saved theme from localStorage (defaulting to light) and applies it to the app.
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(saved);
}

// The next function computes a ranking score for a feed item (service, promotion, or post) based on proximity, affinity, and recency. It uses the weights defined in the store to calculate a weighted score that determines the item's relevance in the feed.
function computeRankScore(item) {
  const totalWeight =
    store.weights.proximity + store.weights.affinity + store.weights.recency || 1;

  const wProx = store.weights.proximity / totalWeight;
  const wAffin = store.weights.affinity / totalWeight;
  const wRec = store.weights.recency / totalWeight;

  const distanceKm = item.distanceKm ?? 10;
  const proximityScore =
    item.scope === "LOCAL" ? Math.max(20, 100 - distanceKm * 3) : 75;

  const affinityScore = store.followingIds.has(item.providerId) ? 100 : 30;
  const hoursAgo = Math.max(0, item.hoursAgo ?? 0);
  const recencyScore = Math.max(15, 100 * Math.exp(-hoursAgo / 24));

  return Math.round(
    wProx * proximityScore + wAffin * affinityScore + wRec * recencyScore
  );
}

/* ==========================================
   3. HELPERS & SECURITY SANITIZATION
   ========================================== */

// The next function retrieves a provider object from the store based on the given provider ID. It returns the provider if found, or undefined if not found.
function getProvider(providerId) {
  return store.providers.find((p) => p.id === providerId);
}

// The next function escapes HTML special characters in a string to prevent XSS attacks. It replaces &, <, >, ", and ' with their corresponding HTML entities.
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

// The next function validates a publication link to ensure it is a safe HTTP or HTTPS URL. It returns the sanitized URL if valid, or an empty string if invalid.
const MAX_PUBLICATION_PHOTO_SIZE = 1024 * 1024;
const PUBLICATION_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

function getSafePublicationLink(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

// The next function checks if a publication photo is a safe base64-encoded image. It validates that the value is a string and matches the expected data URL format for JPEG, PNG, GIF, or WebP images.
function isSafePublicationPhoto(value) {
  return (
    typeof value === "string" &&
    /^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}


// The next function renders the HTML for a publication's media content, including a photo and/or a link. It checks if the photo is safe and generates the appropriate HTML elements with proper escaping to prevent XSS attacks.
function renderPublicationMedia(publication, profileName) {
  const photo = isSafePublicationPhoto(publication.photo)
    ? `<img class="publication-photo" src="${publication.photo}" alt="Photo shared by ${escapeHTML(profileName)}" loading="lazy" />`
    : "";
  const link = getSafePublicationLink(publication.link);
  const linkHtml = link
    ? `<a class="publication-link" href="${escapeHTML(link)}" target="_blank" rel="noopener noreferrer">${escapeHTML(link)}</a>`
    : "";
  return `${photo}${linkHtml}`;
}

// The next function reads a publication photo file and converts it to a base64-encoded data URL. It returns a promise that resolves with the data URL or rejects with an error if the file cannot be read.
function readPublicationPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("The selected photo could not be read."));
    });
    reader.addEventListener("error", () => {
      reject(reader.error || new Error("The selected photo could not be read."));
    });
    reader.readAsDataURL(file);
  });
}

// The next function extracts the initials from a provider's name for use in avatar placeholders. It takes the first letter of the first two words in the name, converts them to uppercase, and returns them as a string.
function getProfileInitials(name) {
  return (name || "OP")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();
}

// The next function renders the HTML for a provider's avatar, either displaying their profile photo if available and safe, or falling back to their initials. It ensures that the output is properly escaped to prevent XSS attacks.
function renderProfileAvatarContent(profile) {
  return isSafePublicationPhoto(profile.photo)
    ? `<img class="profile-avatar-image" src="${profile.photo}" alt="${escapeHTML(profile.name)} profile photo" />`
    : escapeHTML(getProfileInitials(profile.name));
}

// The next function renders the HTML for the publication composer form, allowing users to write a public update, add a photo, or share a link. It includes fields for the publication content, attachments, audience scope, and a submit button. The form is associated with the current user's profile and includes proper escaping to prevent XSS attacks.
function renderPublicationComposer(returnView) {
  const self = getProvider(store.currentUserId);
  return `
    <form id="publication-form" class="feed-composer" data-return-view="${escapeHTML(returnView)}">
      <div class="avatar-sm">${escapeHTML(getProfileInitials(self?.name))}</div>
      <div class="composer-fields">
        <textarea id="publication-input" maxlength="500" aria-label="Write a public update" placeholder="Share an update, project milestone, or useful resource with the community..."></textarea>
        <div class="publication-attachments">
          <label class="sr-only" for="publication-photo">Add a photo</label>
          <input id="publication-photo" type="file" accept="image/jpeg,image/png,image/gif,image/webp" />
          <label class="sr-only" for="publication-link">Share a link</label>
          <input id="publication-link" type="url" placeholder="https:// Share a link (optional)" />
        </div>
        <div class="composer-actions">
          <label class="sr-only" for="publication-scope">Publication audience</label>
          <select id="publication-scope">
            <option value="REMOTE">Worldwide</option>
            <option value="LOCAL">Local community</option>
          </select>
          <button class="btn-primary" type="submit">Publish</button>
        </div>
        <p class="provider-meta composer-help">Write something, add a photo (up to 1 MB), or share a link.</p>
      </div>
    </form>
  `;
}

/* ==========================================
   4. VIEW RENDERERS
   ========================================== */

// The next function renders the view for users who are not signed in. It displays a message prompting them to sign in or launch the demo, along with buttons for signing in/registering and launching the 1-click demo.
function renderSignedOutView() {
  return `
    <section class="panel empty-state">
      <h2>Sign in to explore Operis</h2>
      <p>
        Create an account, sign in with a seeded provider, or launch the 1-click portfolio demo
        to browse services, manage contracts, and chat in real time.
      </p>
      <div class="card-actions empty-state-actions">
        <button class="btn-primary" data-action="open-auth-modal">Sign in / Register</button>
        <button class="btn-secondary" data-action="quick-demo-login">⚡ Launch 1-Click Demo</button>
      </div>
    </section>
  `;
}

// The next function renders the main app view based on the current state in the store. It updates the navigation buttons, sidebar profile, right sidebar, and the main content area according to the selected view (feed, promotions, companies, profile, contracts, or messages). If the user is not signed in, it shows the signed-out view instead.
function renderApp() {
  document.querySelectorAll(".nav-btn").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === store.currentView);
  });

  const authBtn = document.getElementById("open-auth-modal");
  if (authBtn) {
    authBtn.textContent = store.currentUserId ? "Account" : "Sign in";
  }

  // Update the counts in the sidebar and badges
  document.getElementById("following-count").textContent = store.followingIds.size;
  document.getElementById("active-contracts-stat").textContent = store.contracts.length;
  document.getElementById("contract-count-badge").textContent = store.contracts.length;
  document.getElementById("promo-count-badge").textContent = store.promotions.length;

  // Render the sidebar profile and right sidebar
  renderSidebarProfile();
  renderRightSidebar();

  // Render the main content area based on the current view
  const container = document.getElementById("app-content");
  if (!store.currentUserId) {
    container.innerHTML = renderSignedOutView();
    return;
  }

  // Render the main content area based on the current view
  if (store.currentView === "feed") {
    container.innerHTML = renderFeedView();
  } else if (store.currentView === "promotions") {
    container.innerHTML = renderPromotionsView();
  } else if (store.currentView === "companies") {
    container.innerHTML = renderCompaniesView();
  } else if (store.currentView === "profile") {
    container.innerHTML = renderProfileView();
  } else if (store.currentView === "contracts") {
    container.innerHTML = renderContractsView();
  } else if (store.currentView === "messages") {
    container.innerHTML = renderMessagesView();
  }
}

// The next function renders the sidebar profile section, displaying the current user's avatar, name, account type, role, and location. If the user is not signed in, it shows default guest information.
function renderSidebarProfile() {
  const profile = getProvider(store.currentUserId);
  if (!profile) {
    document.getElementById("sidebar-avatar").textContent = "OP";
    document.getElementById("sidebar-profile-name").textContent = "Guest Visitor";
    document.getElementById("sidebar-account-type").textContent = "Not signed in";
    document.getElementById("sidebar-profile-role").textContent =
      "Sign in or launch the demo to explore Operis.";
    document.getElementById("sidebar-profile-location").textContent =
      "Local & Global Marketplace";
    return;
  }
  document.getElementById("sidebar-avatar").innerHTML = renderProfileAvatarContent(profile);
  document.getElementById("sidebar-profile-name").textContent = profile.name;
  document.getElementById("sidebar-account-type").textContent = profile.type;
  document.getElementById("sidebar-profile-role").textContent = profile.role || "";
  document.getElementById("sidebar-profile-location").textContent = profile.headquarters;
}

// The next function renders a promotion card in the feed view. It displays the provider's information, promotion details, promo code, and action buttons for following, claiming via chat, or editing/deleting if the current user is the provider. It also shows the ranking score if provided.
function renderPromoCard(promo, score = null) {
  const provider = getProvider(promo.providerId);
  if (!provider) return "";
  const isFollowing = store.followingIds.has(provider.id);
  const safeProvId = escapeHTML(provider.id);
  const safePromoId = escapeHTML(promo.id);
  const scopeLabel =
    promo.scope === "LOCAL"
      ? `Local · ${escapeHTML(promo.locationLabel)}`
      : `Online · ${escapeHTML(promo.locationLabel)}`;

  return `
    <article class="service-card promo-card">
      <div class="card-top">
        <div class="provider-info">
          <div class="avatar-sm">${escapeHTML(provider.id === store.currentUserId ? getProfileInitials(provider.name) : provider.avatar || "OP")}</div>
          <div>
            <button class="provider-name provider-link" data-action="view-provider" data-provider-id="${safeProvId}">${escapeHTML(provider.name)}</button>
            <div class="provider-meta">${escapeHTML(provider.type)} · Valid until ${escapeHTML(promo.expiresAt)}</div>
          </div>
        </div>
        <div class="badges-row">
          <span class="badge badge-promo">🔥 ${escapeHTML(promo.discountPercent)}% OFF</span>
          <span class="badge ${promo.scope === "LOCAL" ? "badge-local" : "badge-remote"}">${scopeLabel}</span>
          ${score !== null ? `<span class="badge badge-score">Rank: ${score}</span>` : ""}
        </div>
      </div>

      <h3 class="service-title">${escapeHTML(promo.title)}</h3>
      <p class="service-desc">${escapeHTML(promo.description)}</p>

      <div class="promo-code-box">
        <span>Promo Code:</span>
        <code>${escapeHTML(promo.code)}</code>
        <button type="button" class="btn-secondary" data-action="copy-promo" data-code="${escapeHTML(promo.code)}">Copy Code</button>
      </div>

      <div class="card-footer">
        <span class="provider-meta">Expires ${escapeHTML(promo.expiresAt)}</span>
        <div class="card-actions">
          ${
            provider.id === store.currentUserId
              ? `<button class="btn-secondary" data-action="edit-promo" data-promo-id="${safePromoId}">Edit</button>
                 <button class="btn-danger" data-action="delete-promo" data-promo-id="${safePromoId}">Delete</button>`
              : `<button class="btn-secondary ${isFollowing ? "following" : ""}" data-action="toggle-follow" data-provider-id="${safeProvId}">
                  ${isFollowing ? "✓ Following" : "+ Follow"}
                </button>
                <button class="btn-primary" data-action="open-chat" data-provider-id="${safeProvId}">Claim via Chat</button>`
          }
        </div>
      </div>
    </article>
  `;
}

// The next function renders the feed view, which includes services, promotions, and posts. It filters and ranks the items based on the active filter, search query, and ranking score. It generates HTML for each item and returns the combined feed content.
function renderFeedView() {
  const query = store.searchQuery.toLowerCase();

  const feedItems = [
    ...store.services.map((service) => ({ ...service, kind: "service" })),
    ...store.promotions.map((promo) => ({ ...promo, kind: "promo" })),
    ...store.posts.map((post) => ({ ...post, kind: "post" })),
  ];

  const filtered = feedItems
    .map((item) => ({ ...item, score: computeRankScore(item) }))
    .filter((item) => {
      const provider = getProvider(item.providerId);
      const matchesFilter =
        store.activeFilter === "all" ||
        (store.activeFilter === "PROMO" && item.kind === "promo") ||
        (store.activeFilter === "LOCAL" && item.scope === "LOCAL") ||
        (store.activeFilter === "REMOTE" && item.scope === "REMOTE") ||
        (store.activeFilter === "following" && store.followingIds.has(item.providerId));

      const searchableText = [
        item.title,
        item.content,
        item.description,
        item.category,
        item.code,
        item.locationLabel,
        provider?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesFilter && (!query || searchableText.includes(query));
    })
    .sort((a, b) => b.score - a.score);

  const cardsHtml = filtered
    .map((item) => {
      if (item.kind === "promo") {
        return renderPromoCard(item, item.score);
      }

// The next function renders the feed view, which includes services, promotions, and posts. It filters and ranks the items based on the active filter, search query, and ranking score. It generates HTML for each item and returns the combined feed content.
      const provider = getProvider(item.providerId);
      if (!provider) return "";
      const isFollowing = store.followingIds.has(provider.id);
      const safeProvId = escapeHTML(provider.id);
      const safeItemId = escapeHTML(item.id);

// The next function renders the feed view, which includes services, promotions, and posts. It filters and ranks the items based on the active filter, search query, and ranking score. It generates HTML for each item and returns the combined feed content.
      if (item.kind === "post") {
        const isLiked = store.likedPostIds.has(item.id);
        const scopeLabel = item.scope === "LOCAL" ? "Local" : "Worldwide";
        return `
          <article class="service-card publication-card">
            <div class="card-top">
              <div class="provider-info">
                <div class="avatar-sm">${escapeHTML(provider.id === store.currentUserId ? getProfileInitials(provider.name) : provider.avatar || "OP")}</div>
                <div>
                  <button class="provider-name provider-link" data-action="view-provider" data-provider-id="${safeProvId}">${escapeHTML(provider.name)}</button>
                  <div class="provider-meta">${escapeHTML(provider.type)} · ${escapeHTML(item.category)} · ${item.hoursAgo}h ago</div>
                </div>
              </div>
              <div class="badges-row">
                <span class="badge ${item.scope === "LOCAL" ? "badge-local" : "badge-remote"}">${scopeLabel} · ${escapeHTML(item.locationLabel)}</span>
                <span class="badge badge-score">Rank: ${item.score}</span>
              </div>
            </div>
            ${item.content ? `<p class="publication-content">${escapeHTML(item.content)}</p>` : ""}
            ${renderPublicationMedia(item, provider.name)}
            <div class="card-footer publication-footer">
              <span class="provider-meta">${item.likes} ${item.likes === 1 ? "recommendation" : "recommendations"}</span>
              <div class="card-actions">
                <button class="btn-secondary ${isLiked ? "following" : ""}" data-action="toggle-like" data-post-id="${safeItemId}">${isLiked ? "✓ Recommended" : "♡ Recommend"}</button>
                ${
                  provider.id === store.currentUserId
                    ? `<button class="btn-secondary" data-action="edit-post" data-post-id="${safeItemId}">Edit</button>
                       <button class="btn-danger" data-action="delete-post" data-post-id="${safeItemId}">Delete</button>`
                    : `<button class="btn-secondary ${isFollowing ? "following" : ""}" data-action="toggle-follow" data-provider-id="${safeProvId}">${isFollowing ? "✓ Following" : "+ Follow"}</button>
                       <button class="btn-secondary" data-action="open-chat" data-provider-id="${safeProvId}">Message</button>`
                }
              </div>
            </div>
          </article>
        `;
      }

// The next function renders the feed view, which includes services, promotions, and posts. It filters and ranks the items based on the active filter, search query, and ranking score. It generates HTML for each item and returns the combined feed content.
      const scopeBadge =
        item.scope === "LOCAL"
          ? `<span class="badge badge-local">Local · ${escapeHTML(item.locationLabel)}</span>`
          : `<span class="badge badge-remote">Online · ${escapeHTML(item.locationLabel)}</span>`;

      return `
        <article class="service-card">
          <div class="card-top">
            <div class="provider-info">
              <div class="avatar-sm">${escapeHTML(provider.id === store.currentUserId ? getProfileInitials(provider.name) : provider.avatar || "OP")}</div>
              <div>
                <button class="provider-name provider-link" data-action="view-provider" data-provider-id="${safeProvId}">${escapeHTML(provider.name)}</button>
                <div class="provider-meta">${escapeHTML(provider.type)} · ${escapeHTML(item.category)} · ${item.hoursAgo}h ago</div>
              </div>
            </div>
            <div class="badges-row">
              ${scopeBadge}
              <span class="badge badge-score">Rank: ${item.score}</span>
            </div>
          </div>

          <h3 class="service-title">${escapeHTML(item.title)}</h3>
          <p class="service-desc">${escapeHTML(item.description)}</p>

          <div class="card-footer">
            <div class="price-tag">$${escapeHTML(item.rate)} <span>/ ${escapeHTML(item.unit)}</span></div>
            <div class="card-actions">
              ${
                provider.id === store.currentUserId
                  ? `<button class="btn-secondary" data-action="edit-service" data-service-id="${safeItemId}">Edit</button>
                     <button class="btn-danger" data-action="delete-service" data-service-id="${safeItemId}">Delete</button>`
                  : `<button class="btn-secondary ${isFollowing ? "following" : ""}" data-action="toggle-follow" data-provider-id="${safeProvId}">
                      ${isFollowing ? "✓ Following" : "+ Follow"}
                    </button>
                    <button class="btn-secondary" data-action="open-chat" data-provider-id="${safeProvId}">Message</button>
                    <button class="btn-primary" data-action="create-contract" data-service-id="${safeItemId}">Request service</button>`
              }
            </div>
          </div>
        </article>
      `;
    })
    .join("");

// The next function renders the feed view, which includes services, promotions, and posts. It filters and ranks the items based on the active filter, search query, and ranking score. It generates HTML for each item and returns the combined feed content.
  return `
    <div class="feed-header">
      <div>
        <h2>Community feed</h2>
        <span class="provider-meta">Services, promotions, and updates synced with PostgreSQL</span>
      </div>
      <div class="card-actions">
        <button class="btn-secondary" data-action="open-promo-modal">+ Share promo</button>
        <button class="btn-secondary" data-action="open-service-modal">+ Offer a service</button>
      </div>
    </div>
    ${renderPublicationComposer("feed")}
    ${cardsHtml || `<div class="panel empty-state"><h3>No results found</h3><p>Try clearing your search or switching discovery filters.</p></div>`}
  `;
}

// The next function renders the promotions view, displaying active promotions and deals shared by providers. It generates promotion cards for each active promotion and includes a button to share a new promotion. If there are no active promotions, it shows an empty state message.
function renderPromotionsView() {
  const cards = store.promotions.map((p) => renderPromoCard(p)).join("");
  return `
    <div class="feed-header">
      <div>
        <h2>Active Promotions &amp; Deals</h2>
        <span class="provider-meta">Limited-time discounts shared by companies and independent providers</span>
      </div>
      <button class="btn-primary" data-action="open-promo-modal">+ Share Promotion</button>
    </div>
    ${cards || `<div class="panel empty-state"><h3>No active promotions</h3><p>Be the first to share a promotional discount with the Operis network.</p></div>`}
  `;
}

// The next function renders the companies view, displaying a list of providers and companies that users can follow. It generates service cards for each provider, showing their information, bio, and action buttons for following, viewing profiles, or messaging. If there are no providers, it shows an empty state message.
function renderCompaniesView() {
  const cards = store.providers
    .filter((prov) => prov.id !== store.currentUserId)
    .map((prov) => {
      const isFollowing = store.followingIds.has(prov.id);
      const safeProvId = escapeHTML(prov.id);
      return `
        <article class="service-card">
          <div class="card-top">
            <div class="provider-info">
              <div class="avatar-sm">${escapeHTML(prov.avatar || "OP")}</div>
              <div>
                <button class="provider-name provider-link" data-action="view-provider" data-provider-id="${safeProvId}">${escapeHTML(prov.name)}</button>
                <div class="provider-meta">${escapeHTML(prov.type)} · ${escapeHTML(prov.headquarters)} · ${prov.followers} followers</div>
              </div>
            </div>
            <button class="btn-secondary ${isFollowing ? "following" : ""}" data-action="toggle-follow" data-provider-id="${safeProvId}">
              ${isFollowing ? "✓ Following" : "+ Follow"}
            </button>
          </div>
          <p class="service-desc">${escapeHTML(prov.bio)}</p>
          <div class="profile-heading-actions">
            <button class="btn-secondary" data-action="view-provider" data-provider-id="${safeProvId}">View profile</button>
            <button class="btn-secondary" data-action="open-chat" data-provider-id="${safeProvId}">Message</button>
          </div>
        </article>
      `;
    })
    .join("");

  return `
    <div class="feed-header">
      <div>
        <h2>Explore Companies &amp; Providers</h2>
        <span class="provider-meta">Follow companies and specialists to boost their ranking in your feed</span>
      </div>
    </div>
    ${cards || `<div class="panel empty-state"><h3>No providers yet</h3><p>Providers will appear here once accounts exist.</p></div>`}
  `;
}

// The next function renders the profile view for a specific provider. It displays the provider's avatar, name, role, location, bio, and their services, promotions, and posts. If the profile belongs to the current user, it shows edit buttons for managing content. If there are no public activities, it shows an empty state message. 
function renderProfileView() {
  const profile = getProvider(store.selectedProfileId) || getProvider(store.currentUserId);
  if (!profile) return "";
  const isOwnProfile = profile.id === store.currentUserId;
  const safeProvId = escapeHTML(profile.id);
  const services = store.services.filter((service) => service.providerId === profile.id);
  const promos = store.promotions.filter((promo) => promo.providerId === profile.id);
  const posts = store.posts.filter((post) => post.providerId === profile.id);

  const promoCards = promos.map((p) => renderPromoCard(p)).join("");

  const profileItems = [
    ...posts.map((post) => ({
      id: post.id,
      title: post.category,
      description: post.content,
      photo: post.photo,
      link: post.link,
      scope: post.scope,
      kind: "post",
    })),
    ...services.map((service) => ({
      id: service.id,
      title: service.title,
      description: service.description,
      scope: service.scope,
      kind: "service",
      rate: service.rate,
      unit: service.unit,
    })),
  ];

// The next function renders the profile view for a specific provider. It displays the provider's avatar, name, role, location, bio, and their services, promotions, and posts. If the profile belongs to the current user, it shows edit buttons for managing content. If there are no public activities, it shows an empty state message.
  const avatarContent = isOwnProfile
    ? renderProfileAvatarContent(profile)
    : escapeHTML(profile.avatar || "OP");

  const profileCards = profileItems
    .map((item) => {
      const safeItemId = escapeHTML(item.id);
      const ownerActions = isOwnProfile
        ? `<div class="card-actions">
             <button class="btn-secondary" data-action="${item.kind === "post" ? "edit-post" : "edit-service"}" data-${item.kind === "post" ? "post" : "service"}-id="${safeItemId}">Edit</button>
             <button class="btn-danger" data-action="${item.kind === "post" ? "delete-post" : "delete-service"}" data-${item.kind === "post" ? "post" : "service"}-id="${safeItemId}">Delete</button>
           </div>`
        : "";
      return `
        <article class="service-card">
          <div class="card-top">
            <span class="badge ${item.scope === "LOCAL" ? "badge-local" : "badge-remote"}">
              ${item.kind === "post" ? "Publication" : item.scope === "LOCAL" ? "Local service" : "Online service"}
            </span>
            <span class="provider-meta">${escapeHTML(item.title)}</span>
          </div>
          ${item.kind === "service" ? `<h3 class="service-title">${escapeHTML(item.title)}</h3>` : ""}
          ${item.description ? `<p class="service-desc">${escapeHTML(item.description)}</p>` : ""}
          ${item.kind === "post" ? renderPublicationMedia(item, profile.name) : ""}
          <div class="card-footer">
            ${item.kind === "service" ? `<span class="price-tag">$${escapeHTML(item.rate)} <span>/ ${escapeHTML(item.unit)}</span></span>` : "<span></span>"}
            ${ownerActions}
          </div>
        </article>
      `;
    })
    .join("");

  return `
    <section class="profile-page">
      <div class="profile-cover"></div>
      <div class="profile-page-summary panel">
        <div class="avatar-lg">${avatarContent}</div>
        <div class="profile-page-heading">
          <div>
            <h1>${escapeHTML(profile.name)}</h1>
            <p class="profile-role">${escapeHTML(profile.role || profile.type)}</p>
            <p class="provider-meta">${escapeHTML(profile.headquarters)}</p>
          </div>
          <div class="profile-heading-actions">
            ${
              isOwnProfile
                ? `<button class="btn-secondary" data-action="edit-profile">Edit profile</button>
                   <button class="btn-secondary" data-action="open-promo-modal">+ Share promo</button>
                   <button class="btn-primary" data-action="open-service-modal">+ Offer a service</button>`
                : `<button class="btn-secondary ${store.followingIds.has(profile.id) ? "following" : ""}" data-action="toggle-follow" data-provider-id="${safeProvId}">${store.followingIds.has(profile.id) ? "✓ Following" : "+ Follow"}</button>
                   <button class="btn-primary" data-action="open-chat" data-provider-id="${safeProvId}">Message</button>`
            }
          </div>
        </div>
        <div class="profile-page-stats">
          <span><strong>${profile.followers}</strong> followers</span>
          ${isOwnProfile ? `<span><strong>${store.followingIds.size}</strong> following</span>` : ""}
          <span><strong>${services.length}</strong> services</span>
          <span><strong>${promos.length}</strong> promotions</span>
          <span><strong>${posts.length}</strong> publications</span>
        </div>
      </div>
      <section class="panel profile-about">
        <h2>About</h2>
        <p>${escapeHTML(profile.bio)}</p>
      </section>
      ${isOwnProfile ? renderPublicationComposer("profile") : ""}
      ${promoCards}
      ${profileCards || `<div class="panel empty-state"><h3>No public activity yet</h3><p>Services, promotions, and posts will appear here.</p></div>`}
    </section>
  `;
}

// The next function renders the contracts view, displaying the user's active and past service contracts. It generates contract cards for each contract, showing the service title, counterparty, rate, status, and action buttons for managing the contract lifecycle. If there are no contracts, it shows an empty state message.
function renderContractsView() {
  const rows = store.contracts
    .map((cnt) => {
      const safeContractId = escapeHTML(cnt.id);
      const isProvider = cnt.providerId === store.currentUserId;
      const isClient = cnt.clientId === store.currentUserId;
      const roleLabel = isProvider ? "Provider" : "Client";
      const counterparty = isProvider
        ? `Client: ${escapeHTML(cnt.clientName)}`
        : `Provider: ${escapeHTML(cnt.providerName)}`;

      let actionControls = "";
      if (cnt.status === "COMPLETED") {
        actionControls = `<span class="badge badge-local">✓ COMPLETED</span>`;
      } else if (cnt.status === "CANCELLED") {
        actionControls = `<span class="badge badge-cancelled">✕ CANCELLED</span>`;
      } else {
        const primaryBtn =
          cnt.status === "PENDING" && isProvider
            ? `<button class="btn-primary" data-action="set-contract-status" data-contract-id="${safeContractId}" data-next-status="IN_PROGRESS">Start Work →</button>`
            : cnt.status === "IN_PROGRESS" && isClient
            ? `<button class="btn-primary" data-action="set-contract-status" data-contract-id="${safeContractId}" data-next-status="COMPLETED">Mark Completed ✓</button>`
            : "";

        const waitingNote =
          cnt.status === "PENDING" && isClient
            ? `<span class="provider-meta">Waiting for provider to start</span>`
            : cnt.status === "IN_PROGRESS" && isProvider
            ? `<span class="provider-meta">Waiting for client completion</span>`
            : "";

        const cancelBtn = `<button class="btn-danger" data-action="set-contract-status" data-contract-id="${safeContractId}" data-next-status="CANCELLED">Cancel</button>`;

        actionControls = `<div class="contract-actions">${waitingNote}${primaryBtn}${cancelBtn}</div>`;
      }

      return `
        <article class="service-card">
          <div class="card-top">
            <div>
              <div class="badges-row contract-badges">
                <span class="state-pill">${escapeHTML(cnt.status)}</span>
                <span class="badge badge-score">Role: ${roleLabel}</span>
              </div>
              <h3 class="service-title contract-title">${escapeHTML(cnt.serviceTitle)}</h3>
              <p class="provider-meta">${counterparty} · Rate: ${escapeHTML(cnt.rate)} · Updated: ${escapeHTML(cnt.updatedAt)}</p>
            </div>
            ${actionControls}
          </div>
        </article>
      `;
    })
    .join("");

  return `
    <div class="feed-header">
      <div>
        <h2>Service Contracts</h2>
        <span class="provider-meta">Role-enforced lifecycle: PENDING (provider starts) → IN_PROGRESS (client completes)</span>
      </div>
    </div>
    ${rows || `<div class="panel empty-state"><h3>No requests yet</h3><p>Browse the feed and request a service to see it here.</p><button class="btn-primary" data-action="go-feed">Explore services</button></div>`}
  `;
}

// The next function renders the messages view, displaying the chat interface for real-time messaging with providers. It shows a list of chat threads on the left and the active conversation on the right. Users can select a thread, view messages, and send new messages. If there are no contacts, it shows an empty state message.
function renderMessagesView() {
  const activeProv =
    getProvider(store.activeChatProviderId) ||
    store.providers.find((p) => p.id !== store.currentUserId);
  if (!activeProv) {
    return `<div class="panel empty-state"><h3>No contacts available</h3><p>Other providers will appear here once registered.</p></div>`;
  }
  const threadMsgs = store.messages[activeProv.id] || [];

  const threadsHtml = store.providers
    .filter((p) => p.id !== store.currentUserId)
    .map(
      (p) => `
      <button class="thread-btn ${p.id === activeProv.id ? "active" : ""}" data-action="select-thread" data-provider-id="${escapeHTML(p.id)}">
        <strong>${escapeHTML(p.name)}</strong>
        <div class="provider-meta">${escapeHTML(p.type)}</div>
      </button>
    `
    )
    .join("");

  const messagesHtml = threadMsgs
    .map(
      (m) => `
      <div class="msg-bubble ${m.sender === "self" ? "msg-self" : "msg-other"}">
        ${escapeHTML(m.text)}
      </div>
    `
    )
    .join("");

  return `
    <div class="chat-layout">
      <div class="chat-threads">${threadsHtml}</div>
      <div class="chat-window">
        <div>
          <h3 class="chat-heading">Chat with ${escapeHTML(activeProv.name)}</h3>
          <div class="chat-messages">${messagesHtml || `<p class="provider-meta">Start a conversation about this provider's services or promotions.</p>`}</div>
        </div>
        <form id="chat-form" class="chat-input-row">
          <input type="text" id="chat-input" required placeholder="Write a message regarding service scope, promo codes, or rates..." />
          <button type="submit" class="btn-primary">Send</button>
        </form>
      </div>
    </div>
  `;
}

// The next function renders the right sidebar, displaying active promotions, contracts, and a list of companies/providers. It shows a limited number of promotions and contracts, along with follow buttons for providers. If there are no items to display, it shows appropriate messages prompting the user to sign in or indicating no active items.
function renderRightSidebar() {
  document.getElementById("sidebar-promos").innerHTML =
    store.promotions
      .slice(0, 3)
      .map(
        (p) => `
      <div class="mini-item">
        <div>
          <div class="mini-item-title">${escapeHTML(p.title)}</div>
          <div class="provider-meta">Code: <strong>${escapeHTML(p.code)}</strong></div>
        </div>
        <span class="badge badge-promo">${escapeHTML(p.discountPercent)}% OFF</span>
      </div>
    `
      )
      .join("") || `<p class="provider-meta">Sign in to view active promos.</p>`;

  document.getElementById("sidebar-contracts").innerHTML =
    store.contracts
      .map(
        (c) => `
      <div class="mini-item">
        <div>
          <div class="mini-item-title">${escapeHTML(c.serviceTitle)}</div>
          <div class="provider-meta">${escapeHTML(c.providerName)}</div>
        </div>
        <span class="state-pill">${escapeHTML(c.status)}</span>
      </div>
    `
      )
      .join("") || `<p class="provider-meta">No active contracts.</p>`;

  document.getElementById("sidebar-companies").innerHTML =
    store.providers
      .filter((p) => p.id !== store.currentUserId)
      .map((p) => {
        const isFollowing = store.followingIds.has(p.id);
        const safeProvId = escapeHTML(p.id);
        return `
        <div class="mini-item">
          <div>
            <button class="provider-name provider-link" data-action="view-provider" data-provider-id="${safeProvId}">${escapeHTML(p.name)}</button>
            <div class="provider-meta">${escapeHTML(p.type)}</div>
          </div>
          <button class="btn-secondary ${isFollowing ? "following" : ""}" data-action="toggle-follow" data-provider-id="${safeProvId}">
            ${isFollowing ? "Following" : "Follow"}
          </button>
        </div>
      `;
      })
      .join("") || `<p class="provider-meta">Sign in to discover companies.</p>`;
}

/* ==========================================
   5. AUTH MODAL HELPERS
   ========================================== */

// The next function sets the active tab in the authentication modal (login or register). It shows the corresponding form and hides the other, while also clearing any error messages. It updates the tab buttons' active state and ARIA attributes for accessibility.
function setAuthTab(tabName) {
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const errorBox = document.getElementById("auth-error");
  if (errorBox) {
    errorBox.textContent = "";
    errorBox.classList.add("hidden");
  }

  document.querySelectorAll(".auth-tab").forEach((btn) => {
    const active = btn.dataset.authTab === tabName;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });

  loginForm.classList.toggle("hidden", tabName !== "login");
  registerForm.classList.toggle("hidden", tabName !== "register");
}

// The next function displays an authentication error message in the auth modal. It updates the error box's text content and makes it visible by removing the "hidden" class.
function showAuthError(message) {
  const errorBox = document.getElementById("auth-error");
  if (!errorBox) return;
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}

// The next function opens the authentication modal, optionally setting the default tab (login or register) and displaying an error message. It also updates the current session banner if the user is already logged in.
function openAuthModal(defaultTab = "login", errorMessage = "") {
  const modal = document.getElementById("auth-modal");
  const sessionBanner = document.getElementById("auth-current-session");
  if (store.currentUser) {
    document.getElementById("auth-session-name").textContent = store.currentUser.name;
    document.getElementById("auth-session-email").textContent = store.currentUser.email;
    sessionBanner.classList.remove("hidden");
  } else {
    sessionBanner.classList.add("hidden");
  }

  setAuthTab(defaultTab);
  if (errorMessage) showAuthError(errorMessage);
  if (!modal.open) modal.showModal();
}

// The next function opens the profile editing modal. It pre-fills the form fields with the current user's profile information, such as type, name, role, location, and bio. If the user is not logged in, it prompts them to log in first.
function openProfileModal() {
  if (!store.currentUserId) return openAuthModal("login");
  const profile = getProvider(store.currentUserId);
  if (!profile) return;
  document.getElementById("profile-photo-input").value = "";
  document.getElementById("profile-photo-file-name").textContent = "No new photo selected";
  document.getElementById("profile-type-input").value = profile.type || "Independent Provider";
  document.getElementById("profile-name-input").value = profile.name;
  document.getElementById("profile-role-input").value = profile.role || "";
  document.getElementById("profile-location-input").value = profile.headquarters;
  document.getElementById("profile-bio-input").value = profile.bio;
  const profileModal = document.getElementById("profile-modal");
  if (!profileModal.open) profileModal.showModal();
}

// The next function opens a specified dialog element (modal). If the user is not logged in, it prompts them to log in first. If the dialog element is provided and not already open, it shows the modal.
function openDialog(dialogEl) {
  if (!store.currentUserId) return openAuthModal("login");
  if (dialogEl && !dialogEl.open) dialogEl.showModal();
}

// The next function wires up a click event listener on a dialog element to close it when the backdrop (outside the dialog content) is clicked. It checks if the click target is the dialog itself and calls the close method if so.
function wireBackdropClose(dialogEl) {
  dialogEl.addEventListener("click", (e) => {
    if (e.target === dialogEl) dialogEl.close();
  });
}

// The next function handles the demo login process. It sends a POST request to the "/api/auth/demo" endpoint to obtain a demo authentication token. If successful, it completes the authentication session and displays a welcome message. If there is an error, it shows an appropriate error message.
async function runDemoLogin() {
  try {
    const res = await fetch("/api/auth/demo", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      showAuthError(data.error || "Demo login failed.");
      return;
    }
    await completeAuthSession(data.token, `Signed in as ${data.user.name}`);
  } catch {
    showAuthError("Could not connect to the Operis API server.");
  }
}

/* ==========================================
   6. EVENT LISTENERS & API CONTROLLERS
   ========================================== */

// The next block of code sets up event listeners and initializes the application when the DOM content is fully loaded. It handles theme initialization, authentication checks, real-time socket connections, and various UI interactions such as toggling themes, opening modals, submitting forms, and managing user sessions.

document.addEventListener("DOMContentLoaded", async () => {
  initTheme();

  if (getAuthToken()) {
    try {
      await hydrateFromBackend();
      initRealtimeSockets();
    } catch (err) {
      console.error("Failed to initialize Operis backend connection:", err);
      resetStoreForLogout();
    }
  } else {
    openAuthModal("login");
  }

  // Theme Toggle
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  // Auth Modal Controls
  const authModal = document.getElementById("auth-modal");
  wireBackdropClose(authModal);

  document.getElementById("open-auth-modal").addEventListener("click", () => openAuthModal("login"));
  document.getElementById("close-auth-modal").addEventListener("click", () => authModal.close());

  document.querySelectorAll(".auth-tab").forEach((btn) => {
    btn.addEventListener("click", () => setAuthTab(btn.dataset.authTab));
  });

  document.getElementById("demo-login-btn").addEventListener("click", runDemoLogin);

  document.getElementById("fill-provider-demo-btn").addEventListener("click", () => {
    setAuthTab("login");
    document.getElementById("login-email").value = "contact@aethelgard.example.com";
    document.getElementById("login-password").value = "OperisDemo2026!";
    document.getElementById("login-email").focus();
  });

  document.getElementById("logout-btn").addEventListener("click", () => {
    resetStoreForLogout();
    authModal.close();
    renderApp();
    showToast("Signed out.", "info");
  });

  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showAuthError(data.error || "Invalid email or password.");
        return;
      }
      e.target.reset();
      await completeAuthSession(data.token, `Welcome back, ${data.user.name}!`);
    } catch {
      showAuthError("Could not reach the Operis server.");
    }
  });

  document.getElementById("register-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const type = document.getElementById("reg-type").value;
    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        const fieldMsg = data.details
          ? Object.entries(data.details)
              .filter(([, msgs]) => msgs?.length)
              .map(([f, msgs]) => `${f}: ${msgs[0]}`)
              .join(" · ")
          : "";
        showAuthError(fieldMsg || data.error || "Could not create account.");
        return;
      }
      e.target.reset();
      await completeAuthSession(data.token, `Account created! Welcome, ${data.user.name}.`);
    } catch {
      showAuthError("Could not reach the Operis server.");
    }
  });

  // Utility Menu & Modal
  const utilityMenuButton = document.getElementById("utility-menu-toggle");
  const utilityMenu = document.getElementById("utility-menu");
  const utilityModal = document.getElementById("utility-modal");
  wireBackdropClose(utilityModal);

  const utilityPanels = {
    settings: {
      title: "Settings",
      content: `
        <div class="form-group">
          <label for="utility-theme-select">Appearance</label>
          <select id="utility-theme-select">
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
        <p class="provider-meta">Your appearance choice is saved in this browser.</p>
      `,
    },
    privacy: {
      title: "Privacy",
      content: `
        <p class="utility-panel-copy">
          Operis syncs your workspace with the PostgreSQL REST API and Socket.IO server using signed HS256 JWT authentication.
        </p>
      `,
    },
    help: {
      title: "Help",
      content: `
        <p class="utility-panel-copy">To test real-time chat and contract transitions:</p>
        <ol class="utility-panel-list">
          <li>Sign in as <strong>Orlando</strong> (1-click demo) in one browser window.</li>
          <li>Open a second private window and sign in as <strong>Aethelgard</strong> (<code>contact@aethelgard.example.com</code>).</li>
          <li>Send messages in real time or request a service and advance its contract lifecycle across roles.</li>
        </ol>
      `,
    },
  };

  utilityMenuButton.addEventListener("click", () => {
    const opening = utilityMenu.classList.contains("hidden");
    utilityMenu.classList.toggle("hidden");
    utilityMenuButton.setAttribute("aria-expanded", String(opening));
    utilityMenuButton.setAttribute("aria-label", opening ? "Close menu" : "Open menu");
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".utility-menu-wrap")) {
      utilityMenu.classList.add("hidden");
      utilityMenuButton.setAttribute("aria-expanded", "false");
      utilityMenuButton.setAttribute("aria-label", "Open menu");
    }
  });

  utilityMenu.addEventListener("click", (e) => {
    const panelButton = e.target.closest("[data-menu-panel]");
    if (!panelButton) return;
    const panel = utilityPanels[panelButton.dataset.menuPanel];
    if (!panel) return;

    utilityMenu.classList.add("hidden");
    utilityMenuButton.setAttribute("aria-expanded", "false");
    utilityMenuButton.setAttribute("aria-label", "Open menu");
    document.getElementById("utility-modal-title").textContent = panel.title;
    document.getElementById("utility-modal-content").innerHTML = panel.content;
    if (!utilityModal.open) utilityModal.showModal();

    const themeSelect = document.getElementById("utility-theme-select");
    if (themeSelect) {
      themeSelect.value = document.documentElement.getAttribute("data-theme") || "light";
      themeSelect.addEventListener("change", (event) => applyTheme(event.target.value));
    }

    document.getElementById("close-utility-modal").focus();
  });

  document.getElementById("close-utility-modal").addEventListener("click", () => {
    utilityModal.close();
  });

  // Refresh Workspace Data
  document.getElementById("reset-demo-btn").addEventListener("click", async () => {
    if (!getAuthToken()) return openAuthModal("login");
    try {
      await hydrateFromBackend();
      initRealtimeSockets();
      renderApp();
      showToast("Workspace synced with database.", "success");
    } catch {
      showToast("Could not refresh workspace.", "error");
    }
  });

  // AI Copilot Drawer Controls
  const aiDrawer = document.getElementById("ai-drawer");
  document.getElementById("toggle-ai-drawer").addEventListener("click", () => {
    aiDrawer.classList.toggle("hidden");
  });
  document.getElementById("close-ai-drawer").addEventListener("click", () => {
    aiDrawer.classList.add("hidden");
  });

  function appendAiMessage(text, sender) {
    const container = document.getElementById("ai-messages");
    const bubble = document.createElement("div");
    bubble.className = `ai-msg ${sender === "user" ? "ai-msg-user" : "ai-msg-bot"}`;
    bubble.textContent = text;
    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
  }

  async function askServerAi(prompt) {
    if (!store.currentUserId) {
      openAuthModal("login", "Sign in to use the AI Copilot.");
      return;
    }
    appendAiMessage(prompt, "user");
    try {
      const res = await apiFetch("/api/ai/copilot", {
        method: "POST",
        body: JSON.stringify({
          prompt,
          activeChatProviderId: store.activeChatProviderId || undefined,
        }),
      });
      const data = await res.json();
      appendAiMessage(data.reply || data.error || "No response from AI Copilot.", "bot");
    } catch {
      appendAiMessage("Could not reach the AI Copilot server endpoint.", "bot");
    }
  }

  document.getElementById("ai-quick-prompts").addEventListener("click", (e) => {
    const chip = e.target.closest(".ai-chip");
    if (chip) askServerAi(chip.dataset.prompt);
  });

  document.getElementById("ai-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("ai-input");
    const prompt = input.value.trim();
    if (!prompt) return;
    input.value = "";
    askServerAi(prompt);
  });

  // Top Navigation View Switcher
  document.getElementById("nav-tabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".nav-btn");
    if (!btn) return;
    store.currentView = btn.dataset.view;
    if (store.currentView === "profile") store.selectedProfileId = store.currentUserId;
    renderApp();
  });

  // Discovery Filter Buttons
  document.getElementById("filter-buttons").addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-btn");
    if (!btn) return;
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    store.activeFilter = btn.dataset.filter;
    store.currentView = "feed";
    renderApp();
  });

  // Search Input
  document.getElementById("search-input").addEventListener("input", (e) => {
    store.searchQuery = e.target.value;
    if (store.currentView !== "feed") store.currentView = "feed";
    renderApp();
  });

  // Algorithm Weight Sliders
  ["proximity", "affinity", "recency"].forEach((key) => {
    const slider = document.getElementById(`weight-${key}`);
    const label = document.getElementById(`val-${key}`);
    slider.value = store.weights[key];
    label.textContent = `${store.weights[key]}%`;

    slider.addEventListener("input", (e) => {
      store.weights[key] = Number(e.target.value);
      label.textContent = `${e.target.value}%`;
      renderApp();
    });
  });

  // Native Dialog Modals
  const serviceModal = document.getElementById("service-modal");
  const promoModal = document.getElementById("promo-modal");
  const profileModal = document.getElementById("profile-modal");
  const postModal = document.getElementById("post-modal");
  const confirmModal = document.getElementById("confirm-modal");
  const profilePhotoInput = document.getElementById("profile-photo-input");
  const serviceForm = document.getElementById("service-form");
  const promoForm = document.getElementById("promo-form");
  const postEditForm = document.getElementById("post-edit-form");
  const confirmDeleteBtn = document.getElementById("confirm-delete-btn");

  let pendingDeleteHandler = null;

  [serviceModal, promoModal, profileModal, postModal, confirmModal].forEach(wireBackdropClose);

  function openServiceModal(service = null) {
    if (!store.currentUserId) return openAuthModal("login");
    serviceForm.reset();
    serviceForm.dataset.editId = service?.id || "";
    document.getElementById("service-modal-title").textContent = service
      ? "Edit Service"
      : "Publish a Service on Operis";
    document.getElementById("service-submit-btn").textContent = service
      ? "Save Changes"
      : "Publish to Feed";

    if (service) {
      document.getElementById("srv-title").value = service.title || "";
      document.getElementById("srv-scope").value = service.scope || "LOCAL";
      document.getElementById("srv-category").value = service.category || "";
      document.getElementById("srv-rate").value = service.rate ?? "";
      const unitSelect = document.getElementById("srv-unit");
      if (service.unit && !Array.from(unitSelect.options).some((o) => o.value === service.unit)) {
        const opt = document.createElement("option");
        opt.value = service.unit;
        opt.textContent = `per ${service.unit}`;
        unitSelect.appendChild(opt);
      }
      unitSelect.value = service.unit || "hour";
      document.getElementById("srv-location").value = service.locationLabel || "";
      document.getElementById("srv-distance").value =
        service.distanceKm !== null && service.distanceKm !== undefined ? service.distanceKm : "";
      document.getElementById("srv-desc").value = service.description || "";
    }
    openDialog(serviceModal);
  }

  function openPromoModal(promo = null) {
    if (!store.currentUserId) return openAuthModal("login");
    promoForm.reset();
    promoForm.dataset.editId = promo?.id || "";
    document.getElementById("promo-modal-title").textContent = promo
      ? "Edit Promotion"
      : "Share a Promotion";
    document.getElementById("promo-submit-btn").textContent = promo
      ? "Save Changes"
      : "Publish Promotion";

    if (promo) {
      document.getElementById("promo-title").value = promo.title || "";
      document.getElementById("promo-discount").value = promo.discountPercent ?? "";
      document.getElementById("promo-code").value = promo.code || "";
      document.getElementById("promo-scope").value = promo.scope || "REMOTE";
      document.getElementById("promo-expires").value = promo.expiresAt || "";
      document.getElementById("promo-desc").value = promo.description || "";
    }
    openDialog(promoModal);
  }

  function openPostEditModal(post) {
    if (!store.currentUserId) return openAuthModal("login");
    postEditForm.reset();
    postEditForm.dataset.editId = post.id;
    document.getElementById("post-edit-content").value = post.content || "";
    document.getElementById("post-edit-scope").value = post.scope || "REMOTE";
    document.getElementById("post-edit-link").value = post.link || "";
    const removeWrap = document.getElementById("post-remove-photo-wrap");
    const removeCheckbox = document.getElementById("post-remove-photo");
    removeCheckbox.checked = false;
    removeWrap.classList.toggle("hidden", !post.photo);
    openDialog(postModal);
  }

  function openConfirmDelete({ title, message, onConfirm }) {
    document.getElementById("confirm-modal-title").textContent = title;
    document.getElementById("confirm-modal-message").textContent = message;
    pendingDeleteHandler = onConfirm;
    confirmDeleteBtn.disabled = false;
    confirmDeleteBtn.textContent = "Delete";
    if (!confirmModal.open) confirmModal.showModal();
  }

  document.getElementById("select-profile-photo").addEventListener("click", () => {
    profilePhotoInput.click();
  });
  profilePhotoInput.addEventListener("change", () => {
    const selectedFile = profilePhotoInput.files[0];
    document.getElementById("profile-photo-file-name").textContent =
      selectedFile ? selectedFile.name : "No new photo selected";
  });

  document.getElementById("open-service-modal").addEventListener("click", () => openServiceModal());
  document.getElementById("close-service-modal").addEventListener("click", () => serviceModal.close());
  document.getElementById("cancel-service-modal").addEventListener("click", () => serviceModal.close());

  document.getElementById("open-promo-modal").addEventListener("click", () => openPromoModal());
  document.getElementById("close-promo-modal").addEventListener("click", () => promoModal.close());
  document.getElementById("cancel-promo-modal").addEventListener("click", () => promoModal.close());

  document.getElementById("close-profile-modal").addEventListener("click", () => profileModal.close());
  document.getElementById("cancel-profile-modal").addEventListener("click", () => profileModal.close());

  document.getElementById("close-post-modal").addEventListener("click", () => postModal.close());
  document.getElementById("cancel-post-modal").addEventListener("click", () => postModal.close());

  document.getElementById("close-confirm-modal").addEventListener("click", () => confirmModal.close());
  document.getElementById("cancel-confirm-modal").addEventListener("click", () => confirmModal.close());
  confirmDeleteBtn.addEventListener("click", async () => {
    if (typeof pendingDeleteHandler !== "function") return;
    confirmDeleteBtn.disabled = true;
    confirmDeleteBtn.textContent = "Deleting...";
    try {
      await pendingDeleteHandler();
      if (confirmModal.open) confirmModal.close();
    } finally {
      confirmDeleteBtn.disabled = false;
      confirmDeleteBtn.textContent = "Delete";
      pendingDeleteHandler = null;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      utilityMenu.classList.add("hidden");
      utilityMenuButton.setAttribute("aria-expanded", "false");
      utilityMenuButton.setAttribute("aria-label", "Open menu");
      aiDrawer.classList.add("hidden");
    }
  });

  // Delegated Actions
  document.body.addEventListener("click", async (e) => {
    const actionBtn = e.target.closest("[data-action]");
    if (!actionBtn) return;
    const action = actionBtn.dataset.action;

    if (action === "open-auth-modal") {
      openAuthModal("login");
      return;
    }
    if (action === "quick-demo-login") {
      await runDemoLogin();
      return;
    }

    if (!store.currentUserId) {
      openAuthModal("login");
      return;
    }

    if (action === "toggle-follow") {
      const provId = actionBtn.dataset.providerId;
      const res = await apiFetch(`/api/providers/${encodeURIComponent(provId)}/follow`, {
        method: "POST",
      });
      if (!res.ok) return showApiError(res, "Could not update follow state.");

      const { following } = await res.json();
      const provider = getProvider(provId);
      if (following) {
        store.followingIds.add(provId);
        if (provider) provider.followers++;
      } else {
        store.followingIds.delete(provId);
        if (provider) provider.followers = Math.max(0, provider.followers - 1);
      }
      renderApp();
    }

    if (action === "copy-promo") {
      const code = actionBtn.dataset.code;
      navigator.clipboard?.writeText(code);
      actionBtn.textContent = "✓ Copied!";
      showToast(`Promo code ${code} copied.`, "success");
      setTimeout(() => {
        actionBtn.textContent = "Copy Code";
      }, 1500);
    }

    if (action === "create-contract") {
      const res = await apiFetch("/api/contracts", {
        method: "POST",
        body: JSON.stringify({ serviceId: actionBtn.dataset.serviceId }),
      });
      if (!res.ok) return showApiError(res, "Could not create contract.");

      await hydrateFromBackend();
      store.currentView = "contracts";
      renderApp();
      showToast("Service contract requested (PENDING).", "success");
    }

    if (action === "set-contract-status") {
      const contractId = actionBtn.dataset.contractId;
      const nextStatus = actionBtn.dataset.nextStatus;
      const cnt = store.contracts.find((c) => c.id === contractId);
      if (!cnt || !nextStatus) return;

      const res = await apiFetch(`/api/contracts/${encodeURIComponent(cnt.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) return showApiError(res, "Could not update contract status.");

      cnt.status = nextStatus;
      cnt.updatedAt = "Updated just now";
      renderApp();
      showToast(`Contract moved to ${nextStatus}.`, "success");
    }

    if (action === "open-chat" || action === "select-thread") {
      store.activeChatProviderId = actionBtn.dataset.providerId;
      store.currentView = "messages";
      renderApp();
    }

    if (action === "open-profile") {
      store.selectedProfileId = store.currentUserId;
      store.currentView = "profile";
      renderApp();
    }

    if (action === "view-provider") {
      store.selectedProfileId = actionBtn.dataset.providerId;
      store.currentView = "profile";
      renderApp();
    }

    if (action === "toggle-like") {
      const post = store.posts.find((item) => item.id === actionBtn.dataset.postId);
      if (!post) return;
      const res = await apiFetch(`/api/posts/${encodeURIComponent(post.id)}/like`, {
        method: "POST",
      });
      if (!res.ok) return showApiError(res, "Could not update recommendation.");

      const updated = await res.json();
      if (updated.liked) store.likedPostIds.add(post.id);
      else store.likedPostIds.delete(post.id);
      post.likes = updated.likes;
      renderApp();
    }

    if (action === "edit-profile") openProfileModal();

    if (action === "go-feed") {
      store.currentView = "feed";
      renderApp();
    }

    if (action === "open-service-modal") openServiceModal();
    if (action === "open-promo-modal") openPromoModal();

    if (action === "edit-service") {
      const svc = store.services.find((s) => s.id === actionBtn.dataset.serviceId);
      if (svc) openServiceModal(svc);
    }

    if (action === "delete-service") {
      const svc = store.services.find((s) => s.id === actionBtn.dataset.serviceId);
      if (!svc) return;
      openConfirmDelete({
        title: "Delete Service",
        message: `Delete "${svc.title}"? Services with existing contracts cannot be deleted.`,
        onConfirm: async () => {
          const res = await apiFetch(`/api/services/${encodeURIComponent(svc.id)}`, {
            method: "DELETE",
          });
          if (!res.ok) return showApiError(res, "Could not delete service.");
          await hydrateFromBackend();
          renderApp();
          showToast("Service deleted.", "success");
        },
      });
    }

    if (action === "edit-promo") {
      const promo = store.promotions.find((p) => p.id === actionBtn.dataset.promoId);
      if (promo) openPromoModal(promo);
    }

    if (action === "delete-promo") {
      const promo = store.promotions.find((p) => p.id === actionBtn.dataset.promoId);
      if (!promo) return;
      openConfirmDelete({
        title: "Delete Promotion",
        message: `Delete promotion "${promo.title}" (${promo.code})? This cannot be undone.`,
        onConfirm: async () => {
          const res = await apiFetch(`/api/promotions/${encodeURIComponent(promo.id)}`, {
            method: "DELETE",
          });
          if (!res.ok) return showApiError(res, "Could not delete promotion.");
          await hydrateFromBackend();
          renderApp();
          showToast("Promotion deleted.", "success");
        },
      });
    }

    if (action === "edit-post") {
      const post = store.posts.find((p) => p.id === actionBtn.dataset.postId);
      if (post) openPostEditModal(post);
    }

    if (action === "delete-post") {
      const post = store.posts.find((p) => p.id === actionBtn.dataset.postId);
      if (!post) return;
      openConfirmDelete({
        title: "Delete Publication",
        message: "Delete this community publication and its recommendations? This cannot be undone.",
        onConfirm: async () => {
          const res = await apiFetch(`/api/posts/${encodeURIComponent(post.id)}`, {
            method: "DELETE",
          });
          if (!res.ok) return showApiError(res, "Could not delete publication.");
          await hydrateFromBackend();
          renderApp();
          showToast("Publication deleted.", "success");
        },
      });
    }
  });

  // Chat & Publication Submissions
  document.body.addEventListener("submit", async (e) => {
    if (e.target.id === "chat-form") {
      e.preventDefault();
      const input = document.getElementById("chat-input");
      const text = input.value.trim();
      if (!text) return;

      if (!socket || !socket.connected) {
        showToast("Real-time chat is disconnected. Please refresh or sign in again.", "error");
        return;
      }

      input.value = "";
      socket.emit(
        "send_message",
        {
          receiverId: store.activeChatProviderId,
          text,
        },
        (ack) => {
          if (!ack?.ok) {
            input.value = text;
            showToast(ack?.error || "Message could not be sent.", "error");
          }
        }
      );
    }

    if (e.target.id === "publication-form") {
      e.preventDefault();
      const form = e.target;
      const content = document.getElementById("publication-input").value.trim();
      const photoFile = document.getElementById("publication-photo").files[0];
      const rawLink = document.getElementById("publication-link").value.trim();
      const link = getSafePublicationLink(rawLink);

      if (!content && !photoFile && !rawLink) {
        showToast("Write something, add a photo, or share a link before publishing.", "error");
        return;
      }
      if (rawLink && !link) {
        showToast("Please enter a valid HTTP or HTTPS link.", "error");
        return;
      }
      if (photoFile && !PUBLICATION_PHOTO_TYPES.has(photoFile.type)) {
        showToast("Choose a JPEG, PNG, GIF, or WebP photo.", "error");
        return;
      }
      if (photoFile && photoFile.size > MAX_PUBLICATION_PHOTO_SIZE) {
        showToast("Photos must be 1 MB or smaller.", "error");
        return;
      }

      let photoUrl = null;
      if (photoFile) {
        try {
          photoUrl = await readPublicationPhoto(photoFile);
        } catch {
          showToast("The selected photo could not be read.", "error");
          return;
        }
      }

      const scope = document.getElementById("publication-scope").value;
      const self = getProvider(store.currentUserId);
      const res = await apiFetch("/api/posts", {
        method: "POST",
        body: JSON.stringify({
          content,
          photoUrl,
          linkUrl: link || null,
          category: "Community publication",
          scope,
          locationLabel: scope === "LOCAL" ? self?.headquarters || "Local area" : "Worldwide",
          distanceKm: scope === "LOCAL" ? 5 : null,
        }),
      });
      if (!res.ok) return showApiError(res, "Could not publish post.");

      await hydrateFromBackend();
      form.reset();
      store.currentView = form.dataset.returnView === "profile" ? "profile" : "feed";
      renderApp();
      showToast("Publication shared.", "success");
    }
  });

  // Profile Form Submit -> PATCH /api/providers/me
  document.getElementById("profile-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const photoFile = document.getElementById("profile-photo-input").files[0];
    let newPhoto = "";

    if (photoFile) {
      if (!PUBLICATION_PHOTO_TYPES.has(photoFile.type)) {
        showToast("Choose a JPEG, PNG, GIF, or WebP photo.", "error");
        return;
      }
      if (photoFile.size > MAX_PUBLICATION_PHOTO_SIZE) {
        showToast("Choose a photo that is 1 MB or smaller.", "error");
        return;
      }
      try {
        newPhoto = await readPublicationPhoto(photoFile);
      } catch {
        showToast("The selected photo could not be read.", "error");
        return;
      }
    }

    const payload = {
      type: document.getElementById("profile-type-input").value,
      name: document.getElementById("profile-name-input").value.trim(),
      role: document.getElementById("profile-role-input").value.trim(),
      headquarters: document.getElementById("profile-location-input").value.trim(),
      bio: document.getElementById("profile-bio-input").value.trim(),
    };

    const res = await apiFetch("/api/providers/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    if (!res.ok) return showApiError(res, "Could not update profile.");

    const profile = getProvider(store.currentUserId);
    if (profile && newPhoto) profile.photo = newPhoto;

    await hydrateFromBackend();
    if (profileModal.open) profileModal.close();
    renderApp();
    showToast("Profile updated.", "success");
  });

  // Service Form Submit -> POST /api/services or PATCH /api/services/:id
  serviceForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = serviceForm.dataset.editId || "";
    const submitBtn = document.getElementById("service-submit-btn");
    const scope = document.getElementById("srv-scope").value;
    const rawDistance = document.getElementById("srv-distance").value;
    const distanceKm =
      scope === "LOCAL"
        ? rawDistance !== ""
          ? Number(rawDistance)
          : 5.0
        : null;

    submitBtn.disabled = true;
    try {
      const url = editId ? `/api/services/${encodeURIComponent(editId)}` : "/api/services";
      const res = await apiFetch(url, {
        method: editId ? "PATCH" : "POST",
        body: JSON.stringify({
          title: document.getElementById("srv-title").value.trim(),
          scope,
          category: document.getElementById("srv-category").value.trim(),
          locationLabel: document.getElementById("srv-location").value.trim(),
          distanceKm,
          rate: Number(document.getElementById("srv-rate").value),
          unit: document.getElementById("srv-unit").value,
          description: document.getElementById("srv-desc").value.trim(),
        }),
      });
      if (!res.ok) {
        return showApiError(res, editId ? "Could not update service." : "Could not publish service.");
      }

      await hydrateFromBackend();
      if (serviceModal.open) serviceModal.close();
      serviceForm.reset();
      serviceForm.dataset.editId = "";
      if (!editId) store.currentView = "feed";
      renderApp();
      showToast(editId ? "Service updated." : "Service published to the feed.", "success");
    } finally {
      submitBtn.disabled = false;
    }
  });

  // Promo Form Submit -> POST /api/promotions or PATCH /api/promotions/:id
  promoForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = promoForm.dataset.editId || "";
    const submitBtn = document.getElementById("promo-submit-btn");
    const scope = document.getElementById("promo-scope").value;
    const self = getProvider(store.currentUserId);

    submitBtn.disabled = true;
    try {
      const url = editId ? `/api/promotions/${encodeURIComponent(editId)}` : "/api/promotions";
      const res = await apiFetch(url, {
        method: editId ? "PATCH" : "POST",
        body: JSON.stringify({
          title: document.getElementById("promo-title").value.trim(),
          discountPercent: Number(document.getElementById("promo-discount").value),
          code: document.getElementById("promo-code").value.trim().toUpperCase(),
          scope,
          locationLabel: scope === "LOCAL" ? self?.headquarters || "Local area" : "Global Remote",
          distanceKm: scope === "LOCAL" ? 5.0 : null,
          expiresAt: document.getElementById("promo-expires").value,
          description: document.getElementById("promo-desc").value.trim(),
        }),
      });
      if (!res.ok) {
        return showApiError(res, editId ? "Could not update promotion." : "Could not publish promotion.");
      }

      await hydrateFromBackend();
      if (promoModal.open) promoModal.close();
      promoForm.reset();
      promoForm.dataset.editId = "";
      if (!editId) store.currentView = "promotions";
      renderApp();
      showToast(editId ? "Promotion updated." : "Promotion published.", "success");
    } finally {
      submitBtn.disabled = false;
    }
  });

  // Post Edit Form Submit -> PATCH /api/posts/:id
  postEditForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = postEditForm.dataset.editId || "";
    const existing = store.posts.find((p) => p.id === editId);
    if (!editId || !existing) return;

    const content = document.getElementById("post-edit-content").value.trim();
    const scope = document.getElementById("post-edit-scope").value;
    const rawLink = document.getElementById("post-edit-link").value.trim();
    const link = getSafePublicationLink(rawLink);
    const photoFile = document.getElementById("post-edit-photo").files[0];
    const removePhoto = document.getElementById("post-remove-photo").checked;

    if (rawLink && !link) {
      showToast("Please enter a valid HTTP or HTTPS link.", "error");
      return;
    }
    if (photoFile && !PUBLICATION_PHOTO_TYPES.has(photoFile.type)) {
      showToast("Choose a JPEG, PNG, GIF, or WebP photo.", "error");
      return;
    }
    if (photoFile && photoFile.size > MAX_PUBLICATION_PHOTO_SIZE) {
      showToast("Photos must be 1 MB or smaller.", "error");
      return;
    }

    let photoUrl = removePhoto ? null : existing.photo || null;
    if (photoFile) {
      try {
        photoUrl = await readPublicationPhoto(photoFile);
      } catch {
        showToast("The selected photo could not be read.", "error");
        return;
      }
    }

    if (!content && !photoUrl && !link) {
      showToast("Post must include text, a photo, or a link.", "error");
      return;
    }

    const submitBtn = document.getElementById("post-submit-btn");
    const self = getProvider(store.currentUserId);
    submitBtn.disabled = true;
    try {
      const res = await apiFetch(`/api/posts/${encodeURIComponent(editId)}`, {
        method: "PATCH",
        body: JSON.stringify({
          content,
          photoUrl,
          linkUrl: link || null,
          scope,
          locationLabel: scope === "LOCAL" ? self?.headquarters || "Local area" : "Worldwide",
          distanceKm: scope === "LOCAL" ? existing.distanceKm ?? 5 : null,
        }),
      });
      if (!res.ok) return showApiError(res, "Could not update publication.");

      await hydrateFromBackend();
      if (postModal.open) postModal.close();
      postEditForm.reset();
      postEditForm.dataset.editId = "";
      renderApp();
      showToast("Publication updated.", "success");
    } finally {
      submitBtn.disabled = false;
    }
  });

  renderApp();
});
