/**
 * Membership / entitlement gate — extension point for Free / Pro / Team.
 *
 * Later: check subscription status before unlocking city-level COL,
 * multi-country compare beyond N countries, export, etc.
 * Do not implement real payments here; never hardcode API keys.
 */

export type Entitlement =
  | "view_country_macro"
  | "compare_countries"
  | "city_cost_of_living"
  | "export_data";

export type EntitlementContext = {
  /** Placeholder user id; null = anonymous visitor */
  userId: string | null;
  /** Future: "free" | "pro" | "team" */
  plan: "free" | "pro" | "team";
};

/** Free tier defaults for the public MVP skeleton. */
const FREE_ENTITLEMENTS: Entitlement[] = [
  "view_country_macro",
  "compare_countries",
];

/** Compare slot limits by plan (countries in one compare set). */
const COMPARE_LIMIT: Record<EntitlementContext["plan"], number> = {
  free: 3,
  pro: 4,
  team: 8,
};

/**
 * Returns whether the given entitlement is allowed.
 * Always returns true for free-tier macro viewing in MVP.
 */
export function hasEntitlement(
  ctx: EntitlementContext,
  entitlement: Entitlement,
): boolean {
  if (ctx.plan === "pro" || ctx.plan === "team") {
    return true;
  }
  return FREE_ENTITLEMENTS.includes(entitlement);
}

/** Convenience helper for anonymous free visitors. */
export function anonymousContext(): EntitlementContext {
  return { userId: null, plan: "free" };
}

/**
 * Compare quota helpers — Free allows up to 2–3 countries (MVP uses 3).
 * Use `entitlements.compare` for limit / can-add checks in UI.
 */
export const entitlements = {
  compare: {
    limit(ctx: EntitlementContext = anonymousContext()): number {
      return COMPARE_LIMIT[ctx.plan];
    },
    canAdd(
      currentIsos: string[],
      ctx: EntitlementContext = anonymousContext(),
    ): boolean {
      if (!hasEntitlement(ctx, "compare_countries")) return false;
      return currentIsos.length < COMPARE_LIMIT[ctx.plan];
    },
    remaining(
      currentIsos: string[],
      ctx: EntitlementContext = anonymousContext(),
    ): number {
      return Math.max(0, COMPARE_LIMIT[ctx.plan] - currentIsos.length);
    },
  },
};
