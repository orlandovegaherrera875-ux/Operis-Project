import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import { PrismaClient } from "@prisma/client";
import { computeRankScore } from "./ranking.js";
import { runAiCopilot } from "./aiAgent.js";
import {
  hashPassword,
  verifyPassword,
  DUMMY_HASH,
  signToken,
  verifyToken,
  requireAuth,
} from "./auth.js";
import { checkTransition } from "./contractRules.js";
import {
  registerSchema,
  loginSchema,
  profileSchema,
  serviceSchema,
  promotionSchema,
  postSchema,
  contractCreateSchema,
  contractStatusSchema,
  messageSchema,
  copilotSchema,
  normalizeDistance,
} from "./validation.js";
import console from node;"console";

const prisma = new PrismaClient();
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.static("public"));

/** Helper: validate req.body with a Zod schema or send 400. */
function parseBody(schema, req, res) {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      error: "Validation failed.",
      details: result.error.flatten().fieldErrors,
    });
    return null;
  }
  return result.data;
}

// Health check for cloud deployments (Render / Railway)
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "operis-api", version: "1.3.0-beta" });
});

/* ==========================================
   1. AUTHENTICATION ROUTES
   ========================================== */
app.post("/api/auth/register", async (req, res) => {
  const data = parseBody(registerSchema, req, res);
  if (!data) return;

  try {
    const existing = await prisma.provider.findUnique({ where: { email: data.email } });
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await hashPassword(data.password);
    const initials = data.name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] || "")
      .join("")
      .toUpperCase();

    const user = await prisma.provider.create({
      data: {
        email: data.email,
        passwordHash,
        name: data.name,
        avatar: initials || "OP",
        type: data.type,
        role: "Operis Member",
        headquarters: "Online worldwide",
        bio: "New member on Operis.",
      },
      select: { id: true, email: true, name: true, type: true },
    });

    res.status(201).json({ token: signToken(user.id), user });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Could not register account." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const data = parseBody(loginSchema, req, res);
  if (!data) return;

  try {
    const user = await prisma.provider.findUnique({ where: { email: data.email } });
    const hashToCompare = user?.passwordHash || DUMMY_HASH;
    const valid = await verifyPassword(data.password, hashToCompare);

    if (!user || !valid) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    res.json({
      token: signToken(user.id),
      user: { id: user.id, email: user.email, name: user.name, type: user.type },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed." });
  }
});

// One-click demo login for recruiters (signs in as seeded "prov-self")
app.post("/api/auth/demo", async (_req, res) => {
  try {
    const demoUser = await prisma.provider.findUnique({
      where: { id: "prov-self" },
      select: { id: true, email: true, name: true, type: true },
    });
    if (!demoUser) {
      return res.status(404).json({ error: "Demo account not seeded yet." });
    }
    res.json({ token: signToken(demoUser.id), user: demoUser });
  } catch (err) {
    console.error("Demo login error:", err);
    res.status(500).json({ error: "Demo login failed." });
  }
});

/* ==========================================
   2. BOOTSTRAP WORKSPACE (AUTHENTICATED)
   ========================================== */
app.get("/api/bootstrap", requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const [providers, services, promotions, posts, contracts, follows, messages] =
      await Promise.all([
        prisma.provider.findMany({
          select: {
            id: true,
            name: true,
            avatar: true,
            role: true,
            type: true,
            headquarters: true,
            bio: true,
            _count: { select: { followers: true } },
          },
        }),
        prisma.service.findMany({ orderBy: { createdAt: "desc" } }),
        prisma.promotion.findMany({ orderBy: { createdAt: "desc" } }),
        prisma.post.findMany({ orderBy: { createdAt: "desc" } }),
        prisma.contract.findMany({
          where: { OR: [{ clientId: userId }, { providerId: userId }] },
          include: { service: true, provider: { select: { id: true, name: true } } },
          orderBy: { updatedAt: "desc" },
        }),
        prisma.follow.findMany({ where: { followerId: userId } }),
        prisma.message.findMany({
          where: { OR: [{ senderId: userId }, { receiverId: userId }] },
          orderBy: { createdAt: "asc" },
        }),
      ]);

    const followingIds = follows.map((f) => f.followingId);
    const followingSet = new Set(followingIds);

    res.json({
      currentUserId: userId,
      providers: providers.map(({ _count, ...p }) => ({
        ...p,
        followers: _count.followers,
      })),
      services: services.map((s) => ({ ...s, rankScore: computeRankScore(s, followingSet) })),
      promotions: promotions.map((p) => ({ ...p, rankScore: computeRankScore(p, followingSet) })),
      posts: posts.map((post) => ({ ...post, rankScore: computeRankScore(post, followingSet) })),
      contracts,
      followingIds,
      messages,
    });
  } catch (err) {
    console.error("Bootstrap error:", err);
    res.status(500).json({ error: "Failed to load Operis workspace data." });
  }
});

/* ==========================================
   3. PROFILE, SERVICES, PROMOS & POSTS
   ========================================== */
app.patch("/api/providers/me", requireAuth, async (req, res) => {
  const data = parseBody(profileSchema, req, res);
  if (!data) return;

  try {
    const updated = await prisma.provider.update({
      where: { id: req.userId },
      data,
      select: { id: true, name: true, role: true, type: true, headquarters: true, bio: true },
    });
    res.json(updated);
  } catch (err) {
    console.error("Profile update error:", err);
    res.status(400).json({ error: "Could not update profile." });
  }
});

app.post("/api/services", requireAuth, async (req, res) => {
  const data = parseBody(serviceSchema, req, res);
  if (!data) return;

  try {
    const service = await prisma.service.create({
      data: { ...normalizeDistance(data), providerId: req.userId },
    });
    res.status(201).json(service);
  } catch (err) {
    console.error("Create service error:", err);
    res.status(400).json({ error: "Could not create service." });
  }
});

app.post("/api/promotions", requireAuth, async (req, res) => {
  const data = parseBody(promotionSchema, req, res);
  if (!data) return;

  try {
    const promo = await prisma.promotion.create({
      data: { ...normalizeDistance(data), providerId: req.userId },
    });
    res.status(201).json(promo);
  } catch (err) {
    console.error("Create promotion error:", err);
    res.status(400).json({ error: "Could not create promotion." });
  }
});

app.post("/api/posts", requireAuth, async (req, res) => {
  const data = parseBody(postSchema, req, res);
  if (!data) return;

  if (!data.content && !data.photoUrl && !data.linkUrl) {
    return res.status(400).json({ error: "Post must include text, a photo, or a link." });
  }

  try {
    const post = await prisma.post.create({
      data: { ...normalizeDistance(data), providerId: req.userId },
    });
    res.status(201).json(post);
  } catch (err) {
    console.error("Create post error:", err);
    res.status(400).json({ error: "Could not create post." });
  }
});

app.post("/api/posts/:id/like", requireAuth, async (req, res) => {
  try {
    const delta = req.body.liked ? 1 : -1;
    const updated = await prisma.post.update({
      where: { id: req.params.id },
      data: { likes: { increment: delta } },
    });
    res.json(updated);
  } catch (err) {
      console.log(`Exception while doing something: ${err}`);
    res.status(400).json({ error: "Could not update recommendation count." });
  }
});

/* ==========================================
   4. SOCIAL GRAPH (FOLLOWS)
   ========================================== */
app.post("/api/providers/:targetId/follow", requireAuth, async (req, res) => {
  const followerId = req.userId;
  const { targetId } = req.params;

  if (followerId === targetId) {
    return res.status(400).json({ error: "You cannot follow yourself." });
  }

  try {
    const existing = await prisma.follow.findUnique({
      where: { followerId_followingId: { followerId, followingId: targetId } },
    });

    if (existing) {
      await prisma.follow.delete({
        where: { followerId_followingId: { followerId, followingId: targetId } },
      });
      return res.json({ following: false });
    }

    await prisma.follow.create({ data: { followerId, followingId: targetId } });
    res.json({ following: true });
  } catch (err) {
    console.error("Follow toggle error:", err);
    res.status(400).json({ error: "Could not toggle follow state." });
  }
});

/* ==========================================
   5. CONTRACT LIFECYCLE STATE MACHINE
   ========================================== */
app.post("/api/contracts", requireAuth, async (req, res) => {
  const data = parseBody(contractCreateSchema, req, res);
  if (!data) return;

  try {
    const service = await prisma.service.findUnique({ where: { id: data.serviceId } });
    if (!service) return res.status(404).json({ error: "Service not found." });
    if (service.providerId === req.userId) {
      return res.status(400).json({ error: "You cannot contract your own service." });
    }

    const contract = await prisma.contract.create({
      data: {
        serviceId: service.id,
        clientId: req.userId,
        providerId: service.providerId,
        rateLabel: `$${service.rate}/${service.unit}`,
        status: "PENDING",
      },
      include: { service: true, provider: { select: { id: true, name: true } } },
    });
    res.status(201).json(contract);
  } catch (err) {
    console.error("Create contract error:", err);
    res.status(400).json({ error: "Could not create contract." });
  }
});

app.patch("/api/contracts/:id/status", requireAuth, async (req, res) => {
  const data = parseBody(contractStatusSchema, req, res);
  if (!data) return;

  try {
    const contract = await prisma.contract.findUnique({ where: { id: req.params.id } });
    if (!contract) return res.status(404).json({ error: "Contract not found." });

    const check = checkTransition(contract, data.status, req.userId);
    if (!check.ok) {
      return res.status(check.code).json({ error: check.reason });
    }

    const updated = await prisma.contract.update({
      where: { id: contract.id },
      data: { status: data.status },
    });
    res.json(updated);
  } catch (err) {
    console.error("Contract status error:", err);
    res.status(400).json({ error: "Could not update contract status." });
  }
});

/* ==========================================
   6. AI COPILOT ENDPOINT
   ========================================== */
app.post("/api/ai/copilot", requireAuth, async (req, res) => {
  const data = parseBody(copilotSchema, req, res);
  if (!data) return;

  try {
    const reply = await runAiCopilot(prisma, data.prompt, data.activeChatProviderId);
    res.json({ reply });
  } catch (err) {
    console.error("AI Copilot error:", err);
    res.status(500).json({ error: "AI Copilot request failed." });
  }
});

/* ==========================================
   7. REAL-TIME WEBSOCKET CHAT (JWT-VERIFIED)
   ========================================== */
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error("Authentication required."));
  try {
    socket.userId = verifyToken(token).sub;
    next();
  } catch {
    next(new Error("Invalid or expired token."));
  }
});

io.on("connection", (socket) => {
  socket.join(`user:${socket.userId}`);

  socket.on("send_message", async (payload) => {
    const parsed = messageSchema.safeParse(payload);
    if (!parsed.success) return;

    const { receiverId, text } = parsed.data;
    const saved = await prisma.message.create({
      data: { senderId: socket.userId, receiverId, text },
    });

    io.to(`user:${socket.userId}`).to(`user:${receiverId}`).emit("new_message", saved);
  });
});

const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, () => {
  console.log(`Operis API & WebSocket server running at http://localhost:${PORT}`);
});