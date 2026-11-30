/**
 * Structured domain tools for the Operis AI Copilot.
 * Designed for direct binding to LLM tool/function-calling in v2.
 */
export const serverAiTools = {
  async searchCatalog(prisma, query) {
    const q = query.trim();
    const scopeFilter = [];
    if (q.toLowerCase().includes("remote")) scopeFilter.push({ scope: "REMOTE" });
    if (q.toLowerCase().includes("local")) scopeFilter.push({ scope: "LOCAL" });

    const services = await prisma.service.findMany({
      where: {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { category: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          ...scopeFilter,
        ],
      },
      include: { provider: true },
      take: 5,
    });

    if (!services.length) {
      return "I couldn't find an exact service match. Try searching for 'engineering', 'property', or 'geometry'.";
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
      include: { provider: true },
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

  if (q.includes("promo") || q.includes("discount") || q.includes("code")) {
    return serverAiTools.getActivePromos(prisma);
  }
  if (q.includes("draft") || q.includes("message") || q.includes("inquiry")) {
    return serverAiTools.draftMessage(prisma, activeChatProviderId);
  }
  return serverAiTools.searchCatalog(prisma, promptText);
}