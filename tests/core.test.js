import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { checkTransition, getAllowedNextStatuses } from "../src/contractRules.js";
import { computeRankScore } from "../src/ranking.js";
import {
  registerSchema,
  profileSchema,
  serviceSchema,
  promotionSchema,
  postSchema,
  contractCreateSchema,
  messageSchema,
  copilotSchema,
  formatValidationError,
  normalizeDistance,
} from "../src/validation.js";
import { extractSearchKeywords, runAiCopilot } from "../src/aiAgent.js";

describe("contractRules — role-aware state machine", () => {
  const base = { clientId: "user-client", providerId: "user-provider" };

  it("allows provider (and only provider) to start a PENDING contract", () => {
    const pending = { ...base, status: "PENDING" };
    assert.deepEqual(checkTransition(pending, "IN_PROGRESS", "user-provider"), { ok: true });

    const clientAttempt = checkTransition(pending, "IN_PROGRESS", "user-client");
    assert.equal(clientAttempt.ok, false);
    assert.equal(clientAttempt.code, 403);
  });

  it("allows client (and only client) to complete an IN_PROGRESS contract", () => {
    const inProgress = { ...base, status: "IN_PROGRESS" };
    assert.deepEqual(checkTransition(inProgress, "COMPLETED", "user-client"), { ok: true });

    const providerAttempt = checkTransition(inProgress, "COMPLETED", "user-provider");
    assert.equal(providerAttempt.ok, false);
    assert.equal(providerAttempt.code, 403);
  });

  it("allows either party to cancel non-final contracts", () => {
    for (const status of ["PENDING", "IN_PROGRESS"]) {
      const c = { ...base, status };
      assert.deepEqual(checkTransition(c, "CANCELLED", "user-client"), { ok: true });
      assert.deepEqual(checkTransition(c, "CANCELLED", "user-provider"), { ok: true });
    }
  });

  it("rejects non-parties with 403 and invalid/final transitions with 409", () => {
    const pending = { ...base, status: "PENDING" };
    assert.equal(checkTransition(pending, "CANCELLED", "stranger").code, 403);
    assert.equal(checkTransition(pending, "COMPLETED", "user-client").code, 409);

    const completed = { ...base, status: "COMPLETED" };
    assert.equal(checkTransition(completed, "CANCELLED", "user-client").code, 409);
    assert.deepEqual(getAllowedNextStatuses(completed, "user-client"), []);
  });

  it("computes allowed next statuses per role", () => {
    const pending = { ...base, status: "PENDING" };
    assert.deepEqual(getAllowedNextStatuses(pending, "user-provider"), ["IN_PROGRESS", "CANCELLED"]);
    assert.deepEqual(getAllowedNextStatuses(pending, "user-client"), ["CANCELLED"]);
  });
});

describe("ranking — computeRankScore", () => {
  it("preserves 0 km distance instead of falling back to 10 km", () => {
    const atZero = computeRankScore(
      { scope: "LOCAL", distanceKm: 0, providerId: "p1", hoursAgo: 0 },
      new Set(),
      { proximity: 100, affinity: 0, recency: 0 }
    );
    const atTen = computeRankScore(
      { scope: "LOCAL", distanceKm: 10, providerId: "p1", hoursAgo: 0 },
      new Set(),
      { proximity: 100, affinity: 0, recency: 0 }
    );
    assert.equal(atZero, 100);
    assert.equal(atTen, 70);
  });

  it("boosts followed providers and decays recency smoothly", () => {
    const unfollowed = computeRankScore(
      { scope: "REMOTE", providerId: "p1", hoursAgo: 0 },
      new Set()
    );
    const followed = computeRankScore(
      { scope: "REMOTE", providerId: "p1", hoursAgo: 0 },
      new Set(["p1"])
    );
    assert.ok(followed > unfollowed);

    const fresh = computeRankScore(
      { scope: "REMOTE", providerId: "p1", hoursAgo: 1 },
      new Set(),
      { proximity: 0, affinity: 0, recency: 100 }
    );
    const dayOld = computeRankScore(
      { scope: "REMOTE", providerId: "p1", hoursAgo: 24 },
      new Set(),
      { proximity: 0, affinity: 0, recency: 100 }
    );
    const weekOld = computeRankScore(
      { scope: "REMOTE", providerId: "p1", hoursAgo: 168 },
      new Set(),
      { proximity: 0, affinity: 0, recency: 100 }
    );
    assert.ok(fresh > dayOld && dayOld > weekOld);
    assert.equal(weekOld, 15);
  });
});

describe("validation — Zod schemas & distance normalization", () => {
  it("normalizes email and rejects short passwords on registration", () => {
    const ok = registerSchema.safeParse({
      email: "  Alice@Example.COM ",
      password: "Password123!",
      name: "Alice Studio",
    });
    assert.equal(ok.success, true);
    assert.equal(ok.data.email, "alice@example.com");
    assert.equal(ok.data.type, "Independent Provider");

    const shortPw = registerSchema.safeParse({
      email: "alice@example.com",
      password: "123",
      name: "Alice",
    });
    assert.equal(shortPw.success, false);
  });

  it("blocks javascript: URLs in posts while allowing https:// links", () => {
    const bad = postSchema.safeParse({
      content: "Check this out",
      linkUrl: "javascript:alert(1)",
      category: "Update",
      scope: "REMOTE",
      locationLabel: "Worldwide",
    });
    assert.equal(bad.success, false);

    const good = postSchema.safeParse({
      content: "Check this out",
      linkUrl: "https://example.com/demo",
      category: "Update",
      scope: "REMOTE",
      locationLabel: "Worldwide",
    });
    assert.equal(good.success, true);
  });

  it("clears distanceKm for REMOTE scope and keeps 0 for LOCAL scope", () => {
    assert.equal(normalizeDistance({ scope: "REMOTE", distanceKm: 12 }).distanceKm, null);
    assert.equal(normalizeDistance({ scope: "LOCAL", distanceKm: 0 }).distanceKm, 0);
  });

  it("validates services and future-dated promotions", () => {
    const svc = serviceSchema.safeParse({
      title: "API Audit",
      scope: "REMOTE",
      category: "Engineering",
      locationLabel: "Global",
      rate: 95,
      unit: "hour",
      description: "Full REST API and SQL query plan audit.",
    });
    assert.equal(svc.success, true);

    const pastPromo = promotionSchema.safeParse({
      title: "Expired Promo",
      discountPercent: 20,
      code: "OLD20",
      scope: "REMOTE",
      locationLabel: "Global",
      expiresAt: "2020-01-01",
      description: "Should fail because expiration date is in the past.",
    });
    assert.equal(pastPromo.success, false);

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayPromo = promotionSchema.safeParse({
      title: "Today Promo",
      discountPercent: 15,
      code: "TODAY15",
      scope: "REMOTE",
      locationLabel: "Global",
      expiresAt: todayStr,
      description: "Valid through end of today UTC.",
    });
    assert.equal(todayPromo.success, true);

    const impossibleDate = promotionSchema.safeParse({
      title: "Impossible Date",
      discountPercent: 15,
      code: "BADDATE",
      scope: "REMOTE",
      locationLabel: "Global",
      expiresAt: "2028-02-31",
      description: "Calendar rollover dates should be rejected.",
    });
    assert.equal(impossibleDate.success, false);

    const farFuturePromo = promotionSchema.safeParse({
      title: "Far Future Promo",
      discountPercent: 15,
      code: "FAR15",
      scope: "REMOTE",
      locationLabel: "Global",
      expiresAt: "2099-01-01",
      description: "Exceeds 5-year expiration cap.",
    });
    assert.equal(farFuturePromo.success, false);

    const numericTimestamp = promotionSchema.safeParse({
      title: "Numeric Timestamp",
      discountPercent: 15,
      code: "NUM15",
      scope: "REMOTE",
      locationLabel: "Global",
      expiresAt: Date.now() + 86400000,
      description: "Raw numeric timestamps should not be coerced.",
    });
    assert.equal(numericTimestamp.success, false);
  });

  it("rejects whitespace-only and >72-byte passwords on registration", () => {
    const spacesOnly = registerSchema.safeParse({
      email: "alice@example.com",
      password: "        ",
      name: "Alice",
    });
    assert.equal(spacesOnly.success, false);

    const tooManyBytes = registerSchema.safeParse({
      email: "alice@example.com",
      password: "🔥".repeat(30),
      name: "Alice",
    });
    assert.equal(tooManyBytes.success, false);
  });

  it("rejects empty profile patches and empty posts with form-level errors", () => {
    const emptyProfile = profileSchema.safeParse({});
    assert.equal(emptyProfile.success, false);
    assert.match(formatValidationError(emptyProfile.error).error, /At least one profile field/);

    const strippedOnly = profileSchema.safeParse({ unknownField: "ignored" });
    assert.equal(strippedOnly.success, false);

    const validProfile = profileSchema.safeParse({ bio: "  Building Operis  " });
    assert.equal(validProfile.success, true);
    assert.equal(validProfile.data.bio, "Building Operis");

    const emptyPost = postSchema.safeParse({
      content: "   ",
      photoUrl: null,
      linkUrl: null,
      category: "Update",
      scope: "REMOTE",
      locationLabel: "Worldwide",
    });
    assert.equal(emptyPost.success, false);
    assert.equal(
      formatValidationError(emptyPost.error).error,
      "Post must include text, a photo, or a link."
    );
  });

  it("trims IDs, rejects blank IDs, and normalizes null activeChatProviderId", () => {
    assert.equal(contractCreateSchema.safeParse({ serviceId: "   " }).success, false);
    assert.equal(messageSchema.safeParse({ receiverId: "   ", text: "Hi" }).success, false);

    const trimmedContract = contractCreateSchema.safeParse({ serviceId: "  svc-1  " });
    assert.equal(trimmedContract.success, true);
    assert.equal(trimmedContract.data.serviceId, "svc-1");

    const copilotNull = copilotSchema.safeParse({
      prompt: "Draft a message",
      activeChatProviderId: null,
    });
    assert.equal(copilotNull.success, true);
    assert.equal(copilotNull.data.activeChatProviderId, undefined);
  });
});

describe("aiAgent — keyword extraction & tool routing", () => {
  it("extracts meaningful search keywords from natural prompts", () => {
    const keywords = extractSearchKeywords("Find top remote engineering services!");
    assert.deepEqual(keywords, ["engineering"]);
  });

  it("routes promo, draft, and catalog queries to the right mock tool", async () => {
    let lastWhere = null;
    const mockPrisma = {
      service: {
        async findMany({ where }) {
          lastWhere = where;
          return [
            {
              title: "Production REST API Audit",
              rate: 95,
              unit: "hour",
              scope: "REMOTE",
              provider: { name: "Kuroshio Cloud" },
            },
          ];
        },
      },
      promotion: {
        async findMany() {
          return [
            {
              discountPercent: 25,
              title: "25% Off Audit",
              code: "KUROSHIO25",
              expiresAt: new Date(Date.now() + 86400000),
              provider: { name: "Kuroshio Cloud" },
            },
          ];
        },
      },
      provider: {
        async findUnique() {
          return {
            name: "Aethelgard Property Group",
            services: [{ title: "Property Management" }],
          };
        },
      },
    };

    const promoReply = await runAiCopilot(mockPrisma, "Show active promo codes");
    assert.match(promoReply, /KUROSHIO25/);

    const draftReply = await runAiCopilot(mockPrisma, "Draft an inquiry message", "prov-1");
    assert.match(draftReply, /Aethelgard Property Group/);

    const searchReply = await runAiCopilot(mockPrisma, "Find top remote engineering services");
    assert.match(searchReply, /Production REST API Audit/);
    assert.equal(lastWhere.scope, "REMOTE");
    assert.ok(Array.isArray(lastWhere.OR) && lastWhere.OR.length > 0);
  });
});
