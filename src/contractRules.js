/**
 * Contract lifecycle:
 *
 *   PENDING ──provider──▶ IN_PROGRESS ──client──▶ COMPLETED
 *      │                       │
 *      └──either party──▶ CANCELLED ◀──either party──┘
 *
 * COMPLETED and CANCELLED are final.
 * Each transition lists which party ("client" | "provider") may perform it.
 */
const TRANSITIONS = {
  PENDING: { IN_PROGRESS: ["provider"], CANCELLED: ["client", "provider"] },
  IN_PROGRESS: { COMPLETED: ["client"], CANCELLED: ["client", "provider"] },
  COMPLETED: {},
  CANCELLED: {},
};

/**
 * @returns {{ok: true} | {ok: false, code: number, reason: string}}
 */
export function checkTransition(contract, nextStatus, userId) {
  const role =
    userId === contract.providerId ? "provider" : userId === contract.clientId ? "client" : null;

  if (!role) {
    return { ok: false, code: 403, reason: "You are not a party to this contract." };
  }

  const allowedRoles = TRANSITIONS[contract.status]?.[nextStatus];
  if (!allowedRoles) {
    return {
      ok: false,
      code: 409,
      reason: `A contract cannot move from ${contract.status} to ${nextStatus}.`,
    };
  }
  if (!allowedRoles.includes(role)) {
    return { ok: false, code: 403, reason: `Only the ${allowedRoles.join(" or ")} can do this.` };
  }
  return { ok: true };
}
