import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

const API = "https://app.recurrente.com/api";

export const billingConfigured = () =>
  Boolean(process.env.RECURRENTE_SECRET_KEY && process.env.RECURRENTE_PRICE_MONTHLY && process.env.RECURRENTE_PRICE_YEARLY && process.env.BILLING_DB_SECRET);

/** Calls the Recurrente API with the secret key (server only). */
export async function recurrente<T = Record<string, unknown>>(path: string, init: { method?: string; body?: unknown } = {}) {
  const key = process.env.RECURRENTE_SECRET_KEY;
  if (!key) throw new Error("RECURRENTE_SECRET_KEY is not set");
  const res = await fetch(`${API}${path}`, {
    method: init.method ?? "GET",
    headers: { "X-SECRET-KEY": key, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

/** The public address of the app, for the return links Recurrente sends people back to. */
export async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export type BillingUpdate = {
  checkoutId?: string | null;
  subscriptionId?: string | null;
  status: "active" | "past_due" | "cancelled";
  paid?: boolean;
  cancelAtPeriodEnd?: boolean | null;
};

/**
 * Writes the subscription state on the matching profile through a database function that checks BILLING_DB_SECRET,
 * so the app never needs the Supabase service key. Returns false when no user matches.
 */
export async function applyBilling(u: BillingUpdate) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("billing_apply", {
    p_secret: process.env.BILLING_DB_SECRET ?? "",
    p_checkout_id: u.checkoutId ?? null,
    p_subscription_id: u.subscriptionId ?? null,
    p_status: u.status,
    p_paid: u.paid ?? false,
    p_cancel_at_period_end: u.cancelAtPeriodEnd ?? null,
  });
  if (error) throw new Error(`billing_apply failed: ${error.message}`);
  return data === true;
}
