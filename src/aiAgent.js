const STOP_WORDS = new Set([
  "find",
  "show",
  "list",
  "search",
  "get",
  "top",
  "best",
  "all",
  "the",
  "for",
  "and",
  "with",
  "from",
  "near",
  "about",
  "service",
  "services",
  "provider",
  "providers",
  "company",
  "companies",
  "remote",
  "local",
  "online",
  "global",
  "hyperlocal",
]);

/**
 * Extracts meaningful search keywords from a natural-language prompt.
 */
export function extractSearchKeywords(query = "") {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word))
    .slice(0, 6);
}

/**
 * Structured domain tools for the Operis AI Copilot.
 * Designed for direct binding to LLM tool/function-calling with a rule-based fallback.
 */
export const serverAiTools = {
  async searchCatalog(prisma, query = "") {
    const lower = query.toLowerCase();
    const keywords = extractSearchKeywords(query);

    const scopeFilter =
      lower.includes("remote") || lower.includes("online") || lower.includes("global")
        ? "REMOTE"
        : lower.includes("local") || lower.includes("nearby")
        ? "LOCAL"
        : null;

    const keywordClauses = keywords.flatMap((word) => [
      { title: { contains: word, mode: "insensitive" } },
      { category: { contains: word, mode: "insensitive" } },
      { description: { contains: word, mode: "insensitive" } },
    ]);

    const where = {};
    if (scopeFilter) where.scope = scopeFilter;
    if (keywordClauses.length > 0) where.OR = keywordClauses;

    const services = await prisma.service.findMany({
      where,
      include: { provider: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    });

    if (!services.length) {
      return "I couldn't find an exact service match. Try searching for 'engineering', 'property', 'geometry', or 'GIS'.";
    }

    return (
      "Here are the top matching services from Operis:\n\n" +
      services
        .map(
          (s) =>
            `• ${s.title} (${s.provider.name}) — $${s.rate}/${s.unit} [${s.scope}]`
        )
        .join("\n")
    );
  },

  async getActivePromos(prisma) {
    const promos = await prisma.promotion.findMany({
      where: { expiresAt: { gte: new Date() } },
      include: { provider: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    });

    if (!promos.length) {
      return "There are no active promotions right now.";
    }

    return promos
      .map((p) => {
        const expiry = new Date(p.expiresAt).toISOString().split("T")[0];
        return `🏷️ ${p.discountPercent}% OFF: ${p.title} (${p.provider.name})\n   Code: ${p.code} · Expires: ${expiry}`;
      })
      .join("\n\n");
  },

  async draftMessage(prisma, activeChatProviderId = "prov-1") {
    const provider = await prisma.provider.findUnique({
      where: { id: activeChatProviderId },
      include: { services: { take: 1 } },
    });

    const name = provider?.name || "Provider";
    const topic = provider?.services?.[0]?.title || "your services on Operis";

    return `Here is a ready-to-send inquiry for ${name}:\n\n"Hi ${name}, I found ${topic} on Operis and would love to discuss scope, availability, and next steps. Are you available for a quick chat this week?"`;
  },
};

/**
 * Intent router called by POST /api/ai/copilot
 */
export async function runAiCopilot(prisma, promptText = "", activeChatProviderId = "prov-1") {
  const q = promptText.toLowerCase();

  if (q.includes("promo") || q.includes("discount") || q.includes("code") || q.includes("deal")) {
    return serverAiTools.getActivePromos(prisma);
  }
  if (q.includes("draft") || q.includes("message") || q.includes("inquiry") || q.includes("proposal")) {
    return serverAiTools.draftMessage(prisma, activeChatProviderId);
  }
  return serverAiTools.searchCatalog(prisma, promptText);
}
