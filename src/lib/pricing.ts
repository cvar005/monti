// Prices and access rules, safe in server code, client code and scripts.

/** Founding membership, charged in quetzales through Recurrente. Amounts are whole quetzales. */
export const PLANS = {
  month: { amount: 45, label: "Mensual" },
  year: { amount: 449, label: "Anual" },
} as const;
export type BillingInterval = keyof typeof PLANS;

/** Months of the monthly price that the yearly plan saves (45 x 12 = 540 vs 449). */
export const YEARLY_SAVINGS = PLANS.month.amount * 12 - PLANS.year.amount;

export type BillingFields = {
  plan: string;
  subscription_status: "none" | "active" | "past_due" | "cancelled";
  trial_ends_at: string | null;
  cancel_at_period_end: boolean;
};

const DAY = 864e5;

/** Whole days left in the free trial (0 when it is over or there is none). */
export function trialDaysLeft(p: Pick<BillingFields, "trial_ends_at">, now = Date.now()) {
  if (!p.trial_ends_at) return 0;
  return Math.max(0, Math.ceil((new Date(p.trial_ends_at).getTime() - now) / DAY));
}

/** Goal guests are free. Everyone else needs a paid subscription (a failed renewal keeps access while Recurrente retries) or an unexpired trial. */
export function isEntitled(p: BillingFields, now = Date.now()) {
  if (p.plan === "guest") return true;
  if (p.subscription_status === "active" || p.subscription_status === "past_due") return true;
  return trialDaysLeft(p, now) > 0;
}

/** True while the person is only on the free trial (no paid subscription yet). */
export function isTrialing(p: BillingFields, now = Date.now()) {
  return p.plan !== "guest" && p.subscription_status !== "active" && p.subscription_status !== "past_due" && trialDaysLeft(p, now) > 0;
}
