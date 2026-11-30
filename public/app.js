const CONTRACT_FLOW = ["PENDING", "IN_PROGRESS", "COMPLETED"];
const TOKEN_KEY = "operis_jwt";
const THEME_KEY = "operis_theme";

let socket = null;

const store = {
  currentUserId: "prov-self",
  currentView: "feed",
  selectedProfileId: "prov-self",
  activeFilter: "all",
  searchQuery: "",
  activeChatProviderId: "prov-1",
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

/* ==========================================
   1. JWT AUTHENTICATION, API & SOCKET.IO
   ========================================== */
function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setAuthToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function ensureAuthToken() {
  const existing = getAuthToken();
  if (existing) return existing;

  const res = await fetch("/api/auth/demo", { method: "POST" });
  if (!res.ok) {
    throw new Error("Demo authentication failed. Confirm the server is running and the DB is seeded.");
  }
  const data = await res.json();
  setAuthToken(data.token);
  return data.token;
}

async function apiFetch(url, options = {}, retried = false) {
  const token = await ensureAuthToken();
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
    Authorization: `Bearer ${token}`,
  };

  const res = await fetch(url, { ...options, headers });

  if (res.status === 401 && !retried) {
    setAuthToken(null);
    return apiFetch(url, options, true);
  }

  return res;
}

async function showApiError(res, fallbackMessage) {
  try {
    const data = await res.json();
    const details = data.details ? `\n${JSON.stringify(data.details)}` : "";
    window.alert(`${data.error || fallbackMessage}${details}`);
  } catch {
    window.alert(fallbackMessage);
  }
}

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

async function hydrateFromBackend() {
  const res = await apiFetch("/api/bootstrap");
  if (!res.ok) throw new Error(`Bootstrap failed (${res.status})`);
  const data = await res.json();

  store.currentUserId = data.currentUserId || "prov-self";
  if (!store.selectedProfileId) store.selectedProfileId = store.currentUserId;

  // Preserve any local profile photo preview across refreshes in the same session
  const previousSelfPhoto = getProvider(store.currentUserId)?.photo || "";

  store.providers = (data.providers || []).map((p) =>
    p.id === store.currentUserId && !p.photo && previousSelfPhoto
      ? { ...p, photo: previousSelfPhoto }
      : p
  );
  store.followingIds = new Set(data.followingIds || []);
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
    serviceTitle: c.service?.title || "Service Request",
    providerName: c.provider?.name || "Provider",
    rate: c.rateLabel,
    status: c.status,
    updatedAt: new Date(c.updatedAt).toLocaleString(),
  }));
}

async function initRealtimeSockets() {
  if (typeof io === "undefined") return;
  if (socket) socket.disconnect();

  const token = await ensureAuthToken();
  socket = io({ auth: { token } });

  socket.on("new_message", (msg) => {
    const partnerId =
      msg.senderId === store.currentUserId ? msg.receiverId : msg.senderId;
    if (!store.messages[partnerId]) store.messages[partnerId] = [];
    store.messages[partnerId].push({
      sender: msg.senderId === store.currentUserId ? "self" : "them",
      text: msg.text,
    });
    if (store.currentView === "messages") renderApp();
  });

  socket.on("connect_error", (err) => {
    console.error("Socket.io connection error:", err.message);
  });
}

/* ==========================================
   2. THEME & ALGORITHMIC RANKING ENGINE
   ========================================== */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
  const toggleBtn = document.getElementById("theme-toggle");
  if (toggleBtn) {
    toggleBtn.textContent = theme === "dark" ? "☀️" : "🌙";
  }
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(saved);
}

function computeRankScore(item) {
  const totalWeight =
    store.weights.proximity + store.weights.affinity + store.weights.recency || 1;

  const wProx = store.weights.proximity / totalWeight;
  const wAffin = store.weights.affinity / totalWeight;
  const wRec = store.weights.recency / totalWeight;

  const proximityScore =
    item.scope === "LOCAL"
      ? Math.max(20, 100 - (item.distanceKm || 10) * 3)
      : 75;

  const affinityScore = store.followingIds.has(item.providerId) ? 100 : 30;
  const recencyScore = Math.max(15, 100 - (item.hoursAgo || 0) * 6);

  return Math.round(
    wProx * proximityScore + wAffin * affinityScore + wRec * recencyScore
  );
}

/* ==========================================
   3. HELPERS & SECURITY SANITIZATION
   ========================================== */
function getProvider(providerId) {
  return store.providers.find((p) => p.id === providerId);
}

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

function isSafePublicationPhoto(value) {
  return (
    typeof value === "string" &&
    /^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}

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

function getProfileInitials(name) {
  return (name || "OP")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();
}

function renderProfileAvatarContent(profile) {
  return isSafePublicationPhoto(profile.photo)
    ? `<img class="profile-avatar-image" src="${profile.photo}" alt="${escapeHTML(profile.name)} profile photo" />`
    : escapeHTML(getProfileInitials(profile.name));
}

function renderPublicationComposer(returnView) {
  const self = getProvider(store.currentUserId);
  return `
    <form id="publication-form" class="feed-composer" data-return-view="${returnView}">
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
function renderApp() {
  document.querySelectorAll(".nav-btn").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === store.currentView);
  });

  document.getElementById("following-count").textContent = store.followingIds.size;
  document.getElementById("active-contracts-stat").textContent = store.contracts.length;
  document.getElementById("contract-count-badge").textContent = store.contracts.length;
  document.getElementById("promo-count-badge").textContent = store.promotions.length;

  renderSidebarProfile();
  renderRightSidebar();

  const container = document.getElementById("app-content");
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

function renderSidebarProfile() {
  const profile = getProvider(store.currentUserId);
  if (!profile) return;
  document.getElementById("sidebar-avatar").innerHTML = renderProfileAvatarContent(profile);
  document.getElementById("sidebar-profile-name").textContent = profile.name;
  document.getElementById("sidebar-account-type").textContent = profile.type;
  document.getElementById("sidebar-profile-role").textContent = profile.role || "";
  document.getElementById("sidebar-profile-location").textContent = profile.headquarters;
}

function renderPromoCard(promo, score = null) {
  const provider = getProvider(promo.providerId);
  if (!provider) return "";
  const isFollowing = store.followingIds.has(provider.id);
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
            <button class="provider-name provider-link" data-action="view-provider" data-provider-id="${provider.id}">${escapeHTML(provider.name)}</button>
            <div class="provider-meta">${escapeHTML(provider.type)} · Valid until ${escapeHTML(promo.expiresAt)}</div>
          </div>
        </div>
        <div class="badges-row">
          <span class="badge badge-promo">🔥 ${promo.discountPercent}% OFF</span>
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
              ? `<button class="btn-secondary" data-action="open-profile">My profile</button>`
              : `<button class="btn-secondary ${isFollowing ? "following" : ""}" data-action="toggle-follow" data-provider-id="${provider.id}">
                  ${isFollowing ? "✓ Following" : "+ Follow"}
                </button>
                <button class="btn-primary" data-action="open-chat" data-provider-id="${provider.id}">Claim via Chat</button>`
          }
        </div>
      </div>
    </article>
  `;
}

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

      const provider = getProvider(item.providerId);
      if (!provider) return "";
      const isFollowing = store.followingIds.has(provider.id);

      if (item.kind === "post") {
        const isLiked = store.likedPostIds.has(item.id);
        const scopeLabel = item.scope === "LOCAL" ? "Local" : "Worldwide";
        return `
          <article class="service-card publication-card">
            <div class="card-top">
              <div class="provider-info">
                <div class="avatar-sm">${escapeHTML(provider.id === store.currentUserId ? getProfileInitials(provider.name) : provider.avatar || "OP")}</div>
                <div>
                  <button class="provider-name provider-link" data-action="view-provider" data-provider-id="${provider.id}">${escapeHTML(provider.name)}</button>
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
                <button class="btn-secondary ${isLiked ? "following" : ""}" data-action="toggle-like" data-post-id="${item.id}">${isLiked ? "✓ Recommended" : "♡ Recommend"}</button>
                ${
                  provider.id === store.currentUserId
                    ? `<button class="btn-secondary" data-action="open-profile">My profile</button>`
                    : `<button class="btn-secondary ${isFollowing ? "following" : ""}" data-action="toggle-follow" data-provider-id="${provider.id}">${isFollowing ? "✓ Following" : "+ Follow"}</button>
                       <button class="btn-secondary" data-action="open-chat" data-provider-id="${provider.id}">Message</button>`
                }
              </div>
            </div>
          </article>
        `;
      }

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
                <button class="provider-name provider-link" data-action="view-provider" data-provider-id="${provider.id}">${escapeHTML(provider.name)}</button>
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
            <div class="price-tag">$${item.rate} <span>/ ${escapeHTML(item.unit)}</span></div>
            <div class="card-actions">
              ${
                provider.id === store.currentUserId
                  ? `<button class="btn-secondary" data-action="open-profile">View my profile</button>`
                  : `<button class="btn-secondary ${isFollowing ? "following" : ""}" data-action="toggle-follow" data-provider-id="${provider.id}">
                      ${isFollowing ? "✓ Following" : "+ Follow"}
                    </button>
                    <button class="btn-secondary" data-action="open-chat" data-provider-id="${provider.id}">Message</button>
                    <button class="btn-primary" data-action="create-contract" data-service-id="${item.id}">Request service</button>`
              }
            </div>
          </div>
        </article>
      `;
    })
    .join("");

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

function renderCompaniesView() {
  const cards = store.providers
    .filter((prov) => prov.id !== store.currentUserId)
    .map((prov) => {
      const isFollowing = store.followingIds.has(prov.id);
      return `
        <article class="service-card">
          <div class="card-top">
            <div class="provider-info">
              <div class="avatar-sm">${escapeHTML(prov.avatar || "OP")}</div>
              <div>
                <button class="provider-name provider-link" data-action="view-provider" data-provider-id="${prov.id}">${escapeHTML(prov.name)}</button>
                <div class="provider-meta">${escapeHTML(prov.type)} · ${escapeHTML(prov.headquarters)} · ${prov.followers} followers</div>
              </div>
            </div>
            <button class="btn-secondary ${isFollowing ? "following" : ""}" data-action="toggle-follow" data-provider-id="${prov.id}">
              ${isFollowing ? "✓ Following" : "+ Follow"}
            </button>
          </div>
          <p class="service-desc">${escapeHTML(prov.bio)}</p>
          <div class="profile-heading-actions">
            <button class="btn-secondary" data-action="view-provider" data-provider-id="${prov.id}">View profile</button>
            <button class="btn-secondary" data-action="open-chat" data-provider-id="${prov.id}">Message</button>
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
    ${cards}
  `;
}

function renderProfileView() {
  const profile = getProvider(store.selectedProfileId) || getProvider(store.currentUserId);
  if (!profile) return "";
  const isOwnProfile = profile.id === store.currentUserId;
  const services = store.services.filter((service) => service.providerId === profile.id);
  const promos = store.promotions.filter((promo) => promo.providerId === profile.id);
  const posts = store.posts.filter((post) => post.providerId === profile.id);

  const promoCards = promos.map((p) => renderPromoCard(p)).join("");

  const profileItems = [
    ...posts.map((post) => ({
      title: post.category,
      description: post.content,
      photo: post.photo,
      link: post.link,
      scope: post.scope,
      kind: "post",
    })),
    ...services.map((service) => ({
      title: service.title,
      description: service.description,
      scope: service.scope,
      kind: "service",
      rate: service.rate,
      unit: service.unit,
    })),
  ];

  const avatarContent = isOwnProfile
    ? renderProfileAvatarContent(profile)
    : escapeHTML(profile.avatar || "OP");

  const profileCards = profileItems
    .map(
      (item) => `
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
            ${item.kind === "service" ? `<span class="price-tag">$${item.rate} <span>/ ${escapeHTML(item.unit)}</span></span>` : "<span></span>"}
          </div>
        </article>
      `
    )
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
                : `<button class="btn-secondary ${store.followingIds.has(profile.id) ? "following" : ""}" data-action="toggle-follow" data-provider-id="${profile.id}">${store.followingIds.has(profile.id) ? "✓ Following" : "+ Follow"}</button>
                   <button class="btn-primary" data-action="open-chat" data-provider-id="${profile.id}">Message</button>`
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

function renderContractsView() {
  const rows = store.contracts
    .map((cnt) => {
      const currentIdx = CONTRACT_FLOW.indexOf(cnt.status);
      const nextStatus =
        currentIdx >= 0 && currentIdx < CONTRACT_FLOW.length - 1
          ? CONTRACT_FLOW[currentIdx + 1]
          : null;

      return `
        <article class="service-card">
          <div class="card-top">
            <div>
              <span class="state-pill">${escapeHTML(cnt.status)}</span>
              <h3 class="service-title" style="margin-top:0.4rem;">${escapeHTML(cnt.serviceTitle)}</h3>
              <p class="provider-meta">Provider: ${escapeHTML(cnt.providerName)} · Rate: ${escapeHTML(cnt.rate)} · Updated: ${escapeHTML(cnt.updatedAt)}</p>
            </div>
            ${
              nextStatus
                ? `<button class="btn-primary" data-action="advance-contract" data-contract-id="${cnt.id}">
                     Advance to ${nextStatus} →
                   </button>`
                : `<span class="badge badge-local">✓ ${escapeHTML(cnt.status)}</span>`
            }
          </div>
        </article>
      `;
    })
    .join("");

  return `
    <div class="feed-header"><div><h2>Service Contracts</h2><span class="provider-meta">Server-validated lifecycle state machine</span></div></div>
    ${rows || `<div class="panel empty-state"><h3>No requests yet</h3><p>Browse the feed and request a service to see it here.</p><button class="btn-primary" data-action="go-feed">Explore services</button></div>`}
  `;
}

function renderMessagesView() {
  const activeProv =
    getProvider(store.activeChatProviderId) ||
    store.providers.find((p) => p.id !== store.currentUserId);
  if (!activeProv) return "";
  const threadMsgs = store.messages[activeProv.id] || [];

  const threadsHtml = store.providers
    .filter((p) => p.id !== store.currentUserId)
    .map(
      (p) => `
      <button class="thread-btn ${p.id === activeProv.id ? "active" : ""}" data-action="select-thread" data-provider-id="${p.id}">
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

function renderRightSidebar() {
  document.getElementById("sidebar-promos").innerHTML = store.promotions
    .slice(0, 3)
    .map(
      (p) => `
      <div class="mini-item">
        <div>
          <div style="font-size:0.84rem; font-weight:600;">${escapeHTML(p.title)}</div>
          <div class="provider-meta">Code: <strong>${escapeHTML(p.code)}</strong></div>
        </div>
        <span class="badge badge-promo">${p.discountPercent}% OFF</span>
      </div>
    `
    )
    .join("");

  document.getElementById("sidebar-contracts").innerHTML = store.contracts
    .map(
      (c) => `
      <div class="mini-item">
        <div>
          <div style="font-size:0.84rem; font-weight:600;">${escapeHTML(c.serviceTitle)}</div>
          <div class="provider-meta">${escapeHTML(c.providerName)}</div>
        </div>
        <span class="state-pill">${escapeHTML(c.status)}</span>
      </div>
    `
    )
    .join("");

  document.getElementById("sidebar-companies").innerHTML = store.providers
    .filter((p) => p.id !== store.currentUserId)
    .map((p) => {
      const isFollowing = store.followingIds.has(p.id);
      return `
        <div class="mini-item">
          <div>
            <button class="provider-name provider-link" data-action="view-provider" data-provider-id="${p.id}">${escapeHTML(p.name)}</button>
            <div class="provider-meta">${escapeHTML(p.type)}</div>
          </div>
          <button class="btn-secondary ${isFollowing ? "following" : ""}" data-action="toggle-follow" data-provider-id="${p.id}">
            ${isFollowing ? "Following" : "Follow"}
          </button>
        </div>
      `;
    })
    .join("");
}

/* ==========================================
   5. EVENT LISTENERS & API CONTROLLERS
   ========================================== */
document.addEventListener("DOMContentLoaded", async () => {
  initTheme();

  try {
    await hydrateFromBackend();
    await initRealtimeSockets();
  } catch (err) {
    console.error("Failed to initialize Operis backend connection:", err);
  }

  // Theme Toggle
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  // Utility Menu & Modal
  const utilityMenuButton = document.getElementById("utility-menu-toggle");
  const utilityMenu = document.getElementById("utility-menu");
  const utilityModal = document.getElementById("utility-modal");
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
          Operis syncs your workspace with the PostgreSQL REST API using JWT authentication.
        </p>
      `,
    },
    help: {
      title: "Help",
      content: `
        <p class="utility-panel-copy">To update your profile photo:</p>
        <ol class="utility-panel-list">
          <li>Open <strong>Edit profile</strong>.</li>
          <li>Select <strong>Select photo</strong> and choose an image.</li>
          <li>Save your profile. JPEG, PNG, GIF, and WebP images up to 1 MB are supported.</li>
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
  utilityModal.addEventListener("click", (e) => {
    if (e.target === utilityModal) utilityModal.close();
  });

  // Refresh Session & Reload From PostgreSQL
  document.getElementById("reset-demo-btn").addEventListener("click", async () => {
    setAuthToken(null);
    await hydrateFromBackend();
    await initRealtimeSockets();
    renderApp();
  });

  // AI Copilot Drawer Controls (Backed by POST /api/ai/copilot)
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
    appendAiMessage(prompt, "user");
    try {
      const res = await apiFetch("/api/ai/copilot", {
        method: "POST",
        body: JSON.stringify({
          prompt,
          activeChatProviderId: store.activeChatProviderId,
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

  // Delegated Actions
  document.body.addEventListener("click", async (e) => {
    const actionBtn = e.target.closest("[data-action]");
    if (!actionBtn) return;
    const action = actionBtn.dataset.action;

    if (action === "toggle-follow") {
      const provId = actionBtn.dataset.providerId;
      const res = await apiFetch(`/api/providers/${provId}/follow`, { method: "POST" });
      if (!res.ok) return showApiError(res, "Could not update follow state.");

      const { following } = await res.json();
      const provider = getProvider(provId);
      if (following) {
        store.followingIds.add(provId);
        if (provider) provider.followers++;
      } else {
        store.followingIds.delete(provId);
        if (provider) provider.followers--;
      }
      renderApp();
    }

    if (action === "copy-promo") {
      const code = actionBtn.dataset.code;
      navigator.clipboard?.writeText(code);
      actionBtn.textContent = "✓ Copied!";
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
    }

    if (action === "advance-contract") {
      const cnt = store.contracts.find((c) => c.id === actionBtn.dataset.contractId);
      if (!cnt) return;
      const idx = CONTRACT_FLOW.indexOf(cnt.status);
      if (idx >= 0 && idx < CONTRACT_FLOW.length - 1) {
        const nextStatus = CONTRACT_FLOW[idx + 1];
        const res = await apiFetch(`/api/contracts/${cnt.id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        });
        if (!res.ok) return showApiError(res, "Could not advance contract status.");

        cnt.status = nextStatus;
        cnt.updatedAt = "Updated just now";
        renderApp();
      }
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
      const liked = !store.likedPostIds.has(post.id);
      const res = await apiFetch(`/api/posts/${post.id}/like`, {
        method: "POST",
        body: JSON.stringify({ liked }),
      });
      if (!res.ok) return showApiError(res, "Could not update recommendation.");

      const updated = await res.json();
      if (liked) store.likedPostIds.add(post.id);
      else store.likedPostIds.delete(post.id);
      post.likes = updated.likes;
      renderApp();
    }

    if (action === "edit-profile") openProfileModal();

    if (action === "go-feed") {
      store.currentView = "feed";
      renderApp();
    }

    if (action === "open-service-modal") {
      document.getElementById("service-modal").classList.remove("hidden");
    }

    if (action === "open-promo-modal") {
      document.getElementById("promo-modal").classList.remove("hidden");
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
        window.alert("Real-time chat is not connected. Make sure /socket.io/socket.io.js is loaded in index.html.");
        return;
      }

      socket.emit("send_message", {
        receiverId: store.activeChatProviderId,
        text,
      });
      input.value = "";
    }

    if (e.target.id === "publication-form") {
      e.preventDefault();
      const form = e.target;
      const content = document.getElementById("publication-input").value.trim();
      const photoFile = document.getElementById("publication-photo").files[0];
      const rawLink = document.getElementById("publication-link").value.trim();
      const link = getSafePublicationLink(rawLink);

      if (!content && !photoFile && !rawLink) {
        window.alert("Write something, add a photo, or share a link before publishing.");
        return;
      }
      if (rawLink && !link) {
        window.alert("Please enter a valid HTTP or HTTPS link.");
        return;
      }
      if (photoFile && !PUBLICATION_PHOTO_TYPES.has(photoFile.type)) {
        window.alert("Choose a JPEG, PNG, GIF, or WebP photo.");
        return;
      }
      if (photoFile && photoFile.size > MAX_PUBLICATION_PHOTO_SIZE) {
        window.alert("Photos must be 1 MB or smaller.");
        return;
      }

      let photoUrl = null;
      if (photoFile) {
        try {
          photoUrl = await readPublicationPhoto(photoFile);
        } catch {
          window.alert("The selected photo could not be read.");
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
    }
  });

  // Modal Controls
  const serviceModal = document.getElementById("service-modal");
  const promoModal = document.getElementById("promo-modal");
  const profileModal = document.getElementById("profile-modal");
  const profilePhotoInput = document.getElementById("profile-photo-input");

  document.getElementById("select-profile-photo").addEventListener("click", () => {
    profilePhotoInput.click();
  });
  profilePhotoInput.addEventListener("change", () => {
    const selectedFile = profilePhotoInput.files[0];
    document.getElementById("profile-photo-file-name").textContent =
      selectedFile ? selectedFile.name : "No new photo selected";
  });

  document.getElementById("open-service-modal").addEventListener("click", () => serviceModal.classList.remove("hidden"));
  document.getElementById("close-service-modal").addEventListener("click", () => serviceModal.classList.add("hidden"));
  document.getElementById("cancel-service-modal").addEventListener("click", () => serviceModal.classList.add("hidden"));

  document.getElementById("open-promo-modal").addEventListener("click", () => promoModal.classList.remove("hidden"));
  document.getElementById("close-promo-modal").addEventListener("click", () => promoModal.classList.add("hidden"));
  document.getElementById("cancel-promo-modal").addEventListener("click", () => promoModal.classList.add("hidden"));

  document.getElementById("close-profile-modal").addEventListener("click", () => profileModal.close());
  document.getElementById("cancel-profile-modal").addEventListener("click", () => profileModal.close());

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      serviceModal.classList.add("hidden");
      promoModal.classList.add("hidden");
      if (profileModal.open) profileModal.close();
      if (utilityModal.open) utilityModal.close();
      utilityMenu.classList.add("hidden");
      utilityMenuButton.setAttribute("aria-expanded", "false");
      utilityMenuButton.setAttribute("aria-label", "Open menu");
      aiDrawer.classList.add("hidden");
    }
  });

  // Profile Form Submit -> PATCH /api/providers/me
  document.getElementById("profile-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const photoFile = document.getElementById("profile-photo-input").files[0];
    let newPhoto = "";

    if (photoFile) {
      if (!PUBLICATION_PHOTO_TYPES.has(photoFile.type)) {
        window.alert("Choose a JPEG, PNG, GIF, or WebP photo.");
        return;
      }
      if (photoFile.size > MAX_PUBLICATION_PHOTO_SIZE) {
        window.alert("Choose a photo that is 1 MB or smaller.");
        return;
      }
      try {
        newPhoto = await readPublicationPhoto(photoFile);
      } catch {
        window.alert("The selected photo could not be read.");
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
  });

  // Service Form Submit -> POST /api/services
  document.getElementById("service-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const scope = document.getElementById("srv-scope").value;
    const res = await apiFetch("/api/services", {
      method: "POST",
      body: JSON.stringify({
        title: document.getElementById("srv-title").value.trim(),
        scope,
        category: document.getElementById("srv-category").value.trim(),
        locationLabel: document.getElementById("srv-location").value.trim(),
        distanceKm: scope === "LOCAL" ? 5.0 : null,
        rate: Number(document.getElementById("srv-rate").value),
        unit: "service",
        description: document.getElementById("srv-desc").value.trim(),
      }),
    });
    if (!res.ok) return showApiError(res, "Could not publish service.");

    await hydrateFromBackend();
    serviceModal.classList.add("hidden");
    e.target.reset();
    store.currentView = "feed";
    renderApp();
  });

  // Promo Form Submit -> POST /api/promotions
  document.getElementById("promo-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const scope = document.getElementById("promo-scope").value;
    const self = getProvider(store.currentUserId);
    const res = await apiFetch("/api/promotions", {
      method: "POST",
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
    if (!res.ok) return showApiError(res, "Could not publish promotion.");

    await hydrateFromBackend();
    promoModal.classList.add("hidden");
    e.target.reset();
    store.currentView = "promotions";
    renderApp();
  });

  renderApp();
});

function openProfileModal() {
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