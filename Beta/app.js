const CONTRACT_FLOW = ["PENDING", "ACCEPTED", "IN_PROGRESS", "COMPLETED"];
const STORAGE_KEY = "operis_state_v1_1";
const THEME_KEY = "operis_theme";

// About this Javcascript file: This is the main application logic for the Operis web app. It manages state, renders views, handles user interactions, and provides AI-assisted features for service discovery and communication.
// This JavaScript is divided into several sections for clarity: 1) Persistence & Theme Engine, 2) Algorithmic Ranking Engine, 3) Modular AI Tool-Calling Foundation, 4) Helpers & Security Sanitization, and 5) View Renderers.

// In this section, we define the initial state of the application, including user preferences, provider data, services, promotions, posts, contracts, and messages. The state is structured to support efficient rendering and interaction within the app.
// The next funtion `getInitialStore` initializes the application state with default values, including the current view, selected profile, active filters, search queries, and various data structures for providers, services, promotions, posts, contracts, and messages. This function is called when the app is first loaded or when the state needs to be reset.
function getInitialStore() {
  return {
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

    // followingIds and likedPostIds are stored as Sets for efficient membership checking and to avoid duplicates. This allows the app to quickly determine if a user is following a provider or has liked a post, which is essential for rendering the UI and managing user interactions.
    //providers, services, promotions, posts, contracts, and messages are stored in arrays of objects. Each object contains relevant data for that entity, such as IDs, titles, descriptions, rates, scopes, and timestamps. This structure allows for easy iteration and rendering of lists in the UI.
    followingIds: new Set(["prov-1", "prov-3"]),
    likedPostIds: new Set(),
    providers: [
      {
        id: "prov-self",
        name: "Orlando Vega",
        photo: "",
        role: "Full-Stack Developer & Physics Researcher",
        type: "Independent Provider",
        headquarters: "Your local area · Online worldwide",
        followers: 14,
        bio: "Full-Stack Developer & Physics Researcher. Available for local and remote software engineering projects.",
      },
      {
        id: "prov-1",
        name: "Aethelgard Property Group",
        avatar: "AP",
        type: "Company",
        headquarters: "Local Metro (4.2 km away)",
        followers: 1240,
        bio: "Full-service residential & commercial property management, tenant screening, and on-site maintenance.",
      },
      {
        id: "prov-2",
        name: "Dr. Lukas Weber — Quantum & Math Lab",
        avatar: "LW",
        type: "Specialist",
        headquarters: "Zurich, Switzerland (Global Remote)",
        followers: 890,
        bio: "1-on-1 online instruction in Differential Geometry, General Relativity, and LaTeX technical typesetting.",
      },
      {
        id: "prov-3",
        name: "Kuroshio Cloud Systems",
        avatar: "KC",
        type: "Company",
        headquarters: "Shibuya, Tokyo (Global Remote)",
        followers: 3420,
        bio: "Distributed Node.js & Python API architecture, PostgreSQL optimization, and remote DevOps consulting.",
      },
      {
        id: "prov-4",
        name: "Vanguard Local Surveying & Drone LiDAR",
        avatar: "VL",
        type: "Company",
        headquarters: "Local District (11.0 km away)",
        followers: 410,
        bio: "High-precision GIS terrain mapping and local building inspections.",
      },
    ],
    services: [
      {
        id: "srv-101",
        providerId: "prov-1",
        title: "Full-Scope Residential & Commercial Property Management",
        scope: "LOCAL",
        category: "Property Management",
        locationLabel: "Within 15 km Radius",
        distanceKm: 4.2,
        rate: 180,
        unit: "month",
        hoursAgo: 2,
        description:
          "Complete local property oversight: 24/7 maintenance dispatch, monthly financial reconciliation, and legal lease compliance.",
      },
      {
        id: "srv-102",
        providerId: "prov-2",
        title: "Advanced Online Seminar: Differential Geometry & Gauge Theory",
        scope: "REMOTE",
        category: "Online Education",
        locationLabel: "Worldwide Live Sessions",
        distanceKm: null,
        rate: 55,
        unit: "hour",
        hoursAgo: 4,
        description:
          "Interactive live remote sessions covering manifolds, fiber bundles, and theoretical physics problem sets with annotated LaTeX notes.",
      },
      {
        id: "srv-103",
        providerId: "prov-3",
        title: "Production REST API & Database Architecture Audit",
        scope: "REMOTE",
        category: "Software Engineering",
        locationLabel: "Global Remote Delivery",
        distanceKm: null,
        rate: 95,
        unit: "hour",
        hoursAgo: 1,
        description:
          "Codebase review, indexing strategy for spatial/relational schemas, and automated CI/CD container setup for engineering teams.",
      },
      {
        id: "srv-104",
        providerId: "prov-4",
        title: "On-Site GIS Topographic & Structural Property Inspection",
        scope: "LOCAL",
        category: "Surveying & GIS",
        locationLabel: "Local Area (11 km)",
        distanceKm: 11.0,
        rate: 240,
        unit: "project",
        hoursAgo: 9,
        description:
          "On-location drone photogrammetry and structural elevation reporting for real estate owners and civil contractors.",
      },
    ],
    promotions: [
      {
        id: "promo-301",
        providerId: "prov-3",
        title: "25% Off First PostgreSQL & API Performance Audit",
        discountPercent: 25,
        code: "KUROSHIO25",
        scope: "REMOTE",
        locationLabel: "Global Remote",
        distanceKm: null,
        expiresAt: "2026-12-31",
        hoursAgo: 1,
        description:
          "New startup and engineering teams receive 25% off a full query plan review, index optimization, and CI/CD audit.",
      },
      {
        id: "promo-302",
        providerId: "prov-1",
        title: "First Month Free Property Onboarding & Inspection",
        discountPercent: 100,
        code: "LOCALWELCOME",
        scope: "LOCAL",
        locationLabel: "Local Metro (4.2 km)",
        distanceKm: 4.2,
        expiresAt: "2026-12-15",
        hoursAgo: 3,
        description:
          "Sign a residential or commercial management plan this month and get full initial inspection and onboarding waived.",
      },
    ],
    posts: [
      {
        id: "post-201",
        providerId: "prov-2",
        content:
          "I just published a new set of visual notes on differential geometry for students beginning their first course. Happy to answer questions and share the materials.",
        category: "Learning resources",
        scope: "REMOTE",
        locationLabel: "Worldwide",
        distanceKm: null,
        hoursAgo: 3,
        likes: 18,
      },
      {
        id: "post-202",
        providerId: "prov-3",
        content:
          "Our engineering team is sharing practical lessons from a recent PostgreSQL performance project: start with query plans, then measure every index change.",
        category: "Engineering insight",
        scope: "REMOTE",
        locationLabel: "Worldwide",
        distanceKm: null,
        hoursAgo: 5,
        likes: 32,
      },
      {
        id: "post-203",
        providerId: "prov-1",
        content:
          "A quick neighborhood update: our maintenance crew has new openings this week for property walkthroughs and seasonal inspections.",
        category: "Community update",
        scope: "LOCAL",
        locationLabel: "Local Metro",
        distanceKm: 4.2,
        hoursAgo: 7,
        likes: 12,
      },
    ],
    contracts: [
      {
        id: "cnt-901",
        serviceId: "srv-101",
        serviceTitle: "Full-Scope Residential & Commercial Property Management",
        providerName: "Aethelgard Property Group",
        scope: "LOCAL",
        rate: "$180/month",
        status: "IN_PROGRESS",
        updatedAt: "Today, 10:15 AM",
      },
    ],
    messages: {
      "prov-1": [
        {
          sender: "them",
          text: "Hello Orlando! Let us know if you need the monthly inspection schedule for your property.",
        },
      ],
      "prov-2": [
        {
          sender: "them",
          text: "Welcome! We can focus our next online session on Riemannian curvature tensors.",
        },
      ],
      "prov-3": [
        {
          sender: "them",
          text: "Hi! Feel free to share your GitHub repository link whenever you're ready for an API review.",
        },
      ],
    },
  };
}

// let store = getInitialStore() is used to initialize the application state when the app is first loaded. It creates a new store object with default values for the current view, selected profile, active filters, search queries, and various data structures for providers, services, promotions, posts, contracts, and messages. This ensures that the app has a consistent starting point and can manage user interactions effectively.
// The next funtions of   
let store = getInitialStore();
/* ==========================================
   1. PERSISTENCE & THEME ENGINE
   ========================================== */
function saveAppState() {
  try {
    const serialized = {
      providers: store.providers,
      services: store.services,
      promotions: store.promotions,
      posts: store.posts,
      contracts: store.contracts,
      messages: store.messages,
      followingIds: Array.from(store.followingIds),
      likedPostIds: Array.from(store.likedPostIds),
      weights: store.weights,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serialized));
    return true;
  } catch (err) {
    console.error("State persistence error:", err);
    return false;
  }
}

function hydrateAppState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);

    if (data.providers) store.providers = data.providers;
    if (data.services) store.services = data.services;
    if (data.promotions) store.promotions = data.promotions;
    if (data.posts) store.posts = data.posts;
    if (data.contracts) store.contracts = data.contracts;
    if (data.messages) store.messages = data.messages;
    if (data.followingIds) store.followingIds = new Set(data.followingIds);
    if (data.likedPostIds) store.likedPostIds = new Set(data.likedPostIds);
    if (data.weights) Object.assign(store.weights, data.weights);
  } catch (err) {
    console.error("Failed to hydrate Operis state:", err);
  }
}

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

/* ==========================================
   2. ALGORITHMIC RANKING ENGINE
   ========================================== */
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
   3. MODULAR AI TOOL-CALLING FOUNDATION (v2 READY)
   ========================================== */
const aiTools = {
  searchCatalog(query) {
    const q = query.toLowerCase();
    const matches = store.services.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        (q.includes("remote") && s.scope === "REMOTE") ||
        (q.includes("local") && s.scope === "LOCAL")
    );
    if (!matches.length) {
      return "I couldn't find an exact service match. Try searching for 'engineering', 'property', or 'geometry'.";
    }
    return matches
      .map((s) => {
        const prov = getProvider(s.providerId);
        return `• ${s.title} (${prov.name}) — $${s.rate}/${s.unit} [${s.scope}]`;
      })
      .join("\n");
  },

  getActivePromos() {
    if (!store.promotions.length) {
      return "There are no active promotions right now.";
    }
    return store.promotions
      .map((p) => {
        const prov = getProvider(p.providerId);
        return `🏷️ ${p.discountPercent}% OFF: ${p.title} (${prov.name})\n   Code: ${p.code} · Expires: ${p.expiresAt}`;
      })
      .join("\n\n");
  },

  draftMessage() {
    const activeProv = getProvider(store.activeChatProviderId) || store.providers[1];
    const provService = store.services.find((s) => s.providerId === activeProv.id);
    const topic = provService ? provService.title : "your services on Operis";
    return `Here is a ready-to-send inquiry for ${activeProv.name}:\n\n"Hi ${activeProv.name}, I found ${topic} on Operis and would love to discuss scope, availability, and next steps. Are you available for a quick chat this week?"`;
  },
};

function handleAiPrompt(promptText) {
  const q = promptText.toLowerCase();
  if (q.includes("promo") || q.includes("discount") || q.includes("code")) {
    return aiTools.getActivePromos();
  }
  if (q.includes("draft") || q.includes("message") || q.includes("inquiry")) {
    return aiTools.draftMessage();
  }
  return `Here are the top matching services from Operis:\n\n${aiTools.searchCatalog(q)}`;
}

/* ==========================================
   4. HELPERS & SECURITY SANITIZATION
   ========================================== */
function getProvider(providerId) {
  return store.providers.find((p) => p.id === providerId);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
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
  return name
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
  return `
    <form id="publication-form" class="feed-composer" data-return-view="${returnView}">
      <div class="avatar-sm">${escapeHTML(getProfileInitials(getProvider("prov-self").name))}</div>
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
   5. VIEW RENDERERS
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
  const profile = getProvider("prov-self");
  document.getElementById("sidebar-avatar").innerHTML = renderProfileAvatarContent(profile);
  document.getElementById("sidebar-profile-name").textContent = profile.name;
  document.getElementById("sidebar-account-type").textContent = profile.type;
  document.getElementById("sidebar-profile-role").textContent = profile.role;
  document.getElementById("sidebar-profile-location").textContent = profile.headquarters;
}

function renderPromoCard(promo, score = null) {
  const provider = getProvider(promo.providerId);
  const isFollowing = store.followingIds.has(provider.id);
  const scopeLabel = promo.scope === "LOCAL" ? `Local · ${escapeHTML(promo.locationLabel)}` : `Online · ${escapeHTML(promo.locationLabel)}`;

  return `
    <article class="service-card promo-card">
      <div class="card-top">
        <div class="provider-info">
          <div class="avatar-sm">${escapeHTML(provider.id === "prov-self" ? getProfileInitials(provider.name) : provider.avatar)}</div>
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
            provider.id === "prov-self"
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
      const isFollowing = store.followingIds.has(provider.id);

      if (item.kind === "post") {
        const isLiked = store.likedPostIds.has(item.id);
        const scopeLabel = item.scope === "LOCAL" ? "Local" : "Worldwide";
        return `
          <article class="service-card publication-card">
            <div class="card-top">
              <div class="provider-info">
                <div class="avatar-sm">${escapeHTML(provider.id === "prov-self" ? getProfileInitials(provider.name) : provider.avatar)}</div>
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
                  provider.id === "prov-self"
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
              <div class="avatar-sm">${escapeHTML(provider.id === "prov-self" ? getProfileInitials(provider.name) : provider.avatar)}</div>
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
                provider.id === "prov-self"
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
        <span class="provider-meta">Services, promotions, and updates ranked for you</span>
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
    .filter((prov) => prov.id !== "prov-self")
    .map((prov) => {
      const isFollowing = store.followingIds.has(prov.id);
      return `
        <article class="service-card">
          <div class="card-top">
            <div class="provider-info">
              <div class="avatar-sm">${escapeHTML(prov.avatar)}</div>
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
  const profile = getProvider(store.selectedProfileId) || getProvider("prov-self");
  const isOwnProfile = profile.id === "prov-self";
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
    : escapeHTML(profile.avatar);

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
        currentIdx < CONTRACT_FLOW.length - 1 ? CONTRACT_FLOW[currentIdx + 1] : null;

      return `
        <article class="service-card">
          <div class="card-top">
            <div>
              <span class="state-pill">${cnt.status}</span>
              <h3 class="service-title" style="margin-top:0.4rem;">${escapeHTML(cnt.serviceTitle)}</h3>
              <p class="provider-meta">Provider: ${escapeHTML(cnt.providerName)} · Rate: ${escapeHTML(cnt.rate)} · Updated: ${escapeHTML(cnt.updatedAt)}</p>
            </div>
            ${
              nextStatus
                ? `<button class="btn-primary" data-action="advance-contract" data-contract-id="${cnt.id}">
                     Advance to ${nextStatus} →
                   </button>`
                : `<span class="badge badge-local">✓ Completed</span>`
            }
          </div>
        </article>
      `;
    })
    .join("");

  return `
    <div class="feed-header"><div><h2>Service Contracts</h2><span class="provider-meta">Interactive lifecycle state machine for requested services</span></div></div>
    ${rows || `<div class="panel empty-state"><h3>No requests yet</h3><p>Browse the feed and request a service to see it here.</p><button class="btn-primary" data-action="go-feed">Explore services</button></div>`}
  `;
}

function renderMessagesView() {
  const activeProv = getProvider(store.activeChatProviderId) || store.providers[1];
  const threadMsgs = store.messages[activeProv.id] || [];

  const threadsHtml = store.providers
    .filter((p) => p.id !== "prov-self")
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
  const promosEl = document.getElementById("sidebar-promos");
  promosEl.innerHTML = store.promotions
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

  const contractsEl = document.getElementById("sidebar-contracts");
  contractsEl.innerHTML = store.contracts
    .map(
      (c) => `
      <div class="mini-item">
        <div>
          <div style="font-size:0.84rem; font-weight:600;">${escapeHTML(c.serviceTitle)}</div>
          <div class="provider-meta">${escapeHTML(c.providerName)}</div>
        </div>
        <span class="state-pill">${c.status}</span>
      </div>
    `
    )
    .join("");

  const companiesEl = document.getElementById("sidebar-companies");
  companiesEl.innerHTML = store.providers
    .filter((p) => p.id !== "prov-self")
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
   6. EVENT LISTENERS & CONTROLLERS
   ========================================== */
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  hydrateAppState();

  // Theme Toggle
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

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
          This Operis demo stores your profile and app data in this browser.
          Profile photos are saved in browser storage and are not uploaded to a server.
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
    utilityModal.classList.remove("hidden");

    const themeSelect = document.getElementById("utility-theme-select");
    if (themeSelect) {
      themeSelect.value = document.documentElement.getAttribute("data-theme") || "light";
      themeSelect.addEventListener("change", (event) => applyTheme(event.target.value));
    }

    document.getElementById("close-utility-modal").focus();
  });

  document.getElementById("close-utility-modal").addEventListener("click", () => {
    utilityModal.classList.add("hidden");
  });
  utilityModal.addEventListener("click", (e) => {
    if (e.target === utilityModal) utilityModal.classList.add("hidden");
  });

  // Reset Demo Data
  document.getElementById("reset-demo-btn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    store = getInitialStore();
    renderApp();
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

  document.getElementById("ai-quick-prompts").addEventListener("click", (e) => {
    const chip = e.target.closest(".ai-chip");
    if (!chip) return;
    const prompt = chip.dataset.prompt;
    appendAiMessage(prompt, "user");
    setTimeout(() => appendAiMessage(handleAiPrompt(prompt), "bot"), 250);
  });

  document.getElementById("ai-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("ai-input");
    const prompt = input.value.trim();
    if (!prompt) return;
    appendAiMessage(prompt, "user");
    input.value = "";
    setTimeout(() => appendAiMessage(handleAiPrompt(prompt), "bot"), 250);
  });

  // Top Navigation View Switcher
  document.getElementById("nav-tabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".nav-btn");
    if (!btn) return;
    store.currentView = btn.dataset.view;
    if (store.currentView === "profile") store.selectedProfileId = "prov-self";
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
      saveAppState();
      renderApp();
    });
  });

  // Delegated Actions
  document.body.addEventListener("click", (e) => {
    const actionBtn = e.target.closest("[data-action]");
    if (!actionBtn) return;
    const action = actionBtn.dataset.action;

    if (action === "toggle-follow") {
      const provId = actionBtn.dataset.providerId;
      const provider = getProvider(provId);
      if (store.followingIds.has(provId)) {
        store.followingIds.delete(provId);
        provider.followers--;
      } else {
        store.followingIds.add(provId);
        provider.followers++;
      }
      saveAppState();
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
      const srv = store.services.find((s) => s.id === actionBtn.dataset.serviceId);
      const prov = getProvider(srv.providerId);
      store.contracts.unshift({
        id: `cnt-${Date.now()}`,
        serviceId: srv.id,
        serviceTitle: srv.title,
        providerName: prov.name,
        scope: srv.scope,
        rate: `$${srv.rate}/${srv.unit}`,
        status: "PENDING",
        updatedAt: "Just now",
      });
      store.currentView = "contracts";
      saveAppState();
      renderApp();
    }

    if (action === "advance-contract") {
      const cnt = store.contracts.find((c) => c.id === actionBtn.dataset.contractId);
      const idx = CONTRACT_FLOW.indexOf(cnt.status);
      if (idx < CONTRACT_FLOW.length - 1) {
        cnt.status = CONTRACT_FLOW[idx + 1];
        cnt.updatedAt = "Updated just now";
        saveAppState();
        renderApp();
      }
    }

    if (action === "open-chat" || action === "select-thread") {
      store.activeChatProviderId = actionBtn.dataset.providerId;
      store.currentView = "messages";
      renderApp();
    }

    if (action === "open-profile") {
      store.selectedProfileId = "prov-self";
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
      if (store.likedPostIds.has(post.id)) {
        store.likedPostIds.delete(post.id);
        post.likes--;
      } else {
        store.likedPostIds.add(post.id);
        post.likes++;
      }
      saveAppState();
      renderApp();
    }

    if (action === "edit-profile") {
      openProfileModal();
    }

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

      const provId = store.activeChatProviderId;
      if (!store.messages[provId]) store.messages[provId] = [];
      store.messages[provId].push({ sender: "self", text });
      input.value = "";
      saveAppState();
      renderApp();

      setTimeout(() => {
        store.messages[provId].push({
          sender: "them",
          text: "Received! We can finalize the schedule, promo discount, and contract terms right away.",
        });
        saveAppState();
        if (store.currentView === "messages") renderApp();
      }, 600);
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

      let photo = "";
      if (photoFile) {
        try {
          photo = await readPublicationPhoto(photoFile);
        } catch {
          window.alert("The selected photo could not be read.");
          return;
        }
      }

      const scope = document.getElementById("publication-scope").value;
      store.posts.unshift({
        id: `post-${Date.now()}`,
        providerId: "prov-self",
        content,
        photo,
        link,
        category: "Community publication",
        scope,
        locationLabel: scope === "LOCAL" ? getProvider("prov-self").headquarters : "Worldwide",
        distanceKm: scope === "LOCAL" ? 5 : null,
        hoursAgo: 0,
        likes: 0,
      });
      saveAppState();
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

  document.getElementById("close-profile-modal").addEventListener("click", () => profileModal.classList.add("hidden"));
  document.getElementById("cancel-profile-modal").addEventListener("click", () => profileModal.classList.add("hidden"));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      serviceModal.classList.add("hidden");
      promoModal.classList.add("hidden");
      profileModal.classList.add("hidden");
      utilityModal.classList.add("hidden");
      utilityMenu.classList.add("hidden");
      utilityMenuButton.setAttribute("aria-expanded", "false");
      utilityMenuButton.setAttribute("aria-label", "Open menu");
      aiDrawer.classList.add("hidden");
    }
  });

  // Profile Form Submit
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

    const profile = getProvider("prov-self");
    const previousProfile = { ...profile };
    profile.type = document.getElementById("profile-type-input").value;
    profile.name = document.getElementById("profile-name-input").value.trim();
    profile.role = document.getElementById("profile-role-input").value.trim();
    profile.headquarters = document.getElementById("profile-location-input").value.trim();
    profile.bio = document.getElementById("profile-bio-input").value.trim();
    if (newPhoto) profile.photo = newPhoto;

    if (!saveAppState()) {
      Object.assign(profile, previousProfile);
      window.alert("Could not save your profile in this browser. Try a smaller photo.");
      return;
    }

    profileModal.classList.add("hidden");
    renderApp();
  });

  // Service Form Submit
  document.getElementById("service-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const scope = document.getElementById("srv-scope").value;
    store.services.unshift({
      id: `srv-${Date.now()}`,
      providerId: "prov-self",
      title: document.getElementById("srv-title").value.trim(),
      scope,
      category: document.getElementById("srv-category").value.trim(),
      locationLabel: document.getElementById("srv-location").value.trim(),
      distanceKm: scope === "LOCAL" ? 5.0 : null,
      rate: Number(document.getElementById("srv-rate").value),
      unit: "service",
      hoursAgo: 0,
      description: document.getElementById("srv-desc").value.trim(),
    });

    saveAppState();
    serviceModal.classList.add("hidden");
    e.target.reset();
    store.currentView = "feed";
    renderApp();
  });

  // Promo Form Submit
  document.getElementById("promo-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const scope = document.getElementById("promo-scope").value;
    store.promotions.unshift({
      id: `promo-${Date.now()}`,
      providerId: "prov-self",
      title: document.getElementById("promo-title").value.trim(),
      discountPercent: Number(document.getElementById("promo-discount").value),
      code: document.getElementById("promo-code").value.trim().toUpperCase(),
      scope,
      locationLabel: scope === "LOCAL" ? getProvider("prov-self").headquarters : "Global Remote",
      distanceKm: scope === "LOCAL" ? 5.0 : null,
      expiresAt: document.getElementById("promo-expires").value,
      hoursAgo: 0,
      description: document.getElementById("promo-desc").value.trim(),
    });

    saveAppState();
    promoModal.classList.add("hidden");
    e.target.reset();
    store.currentView = "promotions";
    renderApp();
  });

  renderApp();
});

function openProfileModal() {
  const profile = getProvider("prov-self");
  document.getElementById("profile-photo-input").value = "";
  document.getElementById("profile-photo-file-name").textContent = "No new photo selected";
  document.getElementById("profile-type-input").value = profile.type || "Independent Provider";
  document.getElementById("profile-name-input").value = profile.name;
  document.getElementById("profile-role-input").value = profile.role;
  document.getElementById("profile-location-input").value = profile.headquarters;
  document.getElementById("profile-bio-input").value = profile.bio;
  document.getElementById("profile-modal").classList.remove("hidden");
}