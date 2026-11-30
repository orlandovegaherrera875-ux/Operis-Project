/**
 * Computes a 0–100 relevance score for feed items using normalized weights.
 * Formula: Score = (Wp * Proximity) + (Wa * Affinity) + (Wr * Recency)
 */
export function computeRankScore(
  item,
  followingSet = new Set(),
  weights = { proximity: 40, affinity: 35, recency: 25 }
) {
  const totalWeight = weights.proximity + weights.affinity + weights.recency || 1;
  const wProx = weights.proximity / totalWeight;
  const wAffin = weights.affinity / totalWeight;
  const wRec = weights.recency / totalWeight;

  // Local items scale by distance; remote items receive a neutral baseline of 75
  const proximityScore =
    item.scope === "LOCAL"
      ? Math.max(20, 100 - (item.distanceKm || 10) * 3)
      : 75;

  // Followed providers get a strong affinity boost
  const affinityScore = followingSet.has(item.providerId) ? 100 : 30;

  // Newer items decay gradually by hours elapsed since creation
  const hoursAgo = item.createdAt
    ? Math.max(0, (Date.now() - new Date(item.createdAt).getTime()) / 36e5)
    : 0;
  const recencyScore = Math.max(15, 100 - hoursAgo * 6);

  return Math.round(
    wProx * proximityScore + wAffin * affinityScore + wRec * recencyScore
  );
}