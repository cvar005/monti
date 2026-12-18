import { NextResponse } from "next/server";
import { Webhook } from "svix";
import { applyBilling, recurrente } from "@/lib/billing";

type Id = { id?: string } | null | undefined;
type RecurrenteEvent = {
  event_type?: string;
  id?: string;
  status?: string;
  type?: string;
  subscription?: Id;
  checkout?: Id;
  cancel_at_period_end?: boolean;
};

// Recurrente subscription status -> what Monti stores
function mapStatus(status: string | undefined): "active" | "past_due" | "cancelled" | null {
  if (status === "active") return "active";
  if (status === "past_due") return "past_due";
  if (status === "cancelled" || status === "unpaid" || status === "unable_to_start" || status === "paused") return "cancelled";
  return null;
}

/** Recurrente sends one signed event per change (Svix). Unknown events get a 200 so they are not retried. */
export async function POST(request: Request) {
  const secret = process.env.RECURRENTE_WEBHOOK_SECRET;
  if (!secret || !process.env.BILLING_DB_SECRET) return NextResponse.json({ error: "not configured" }, { status: 500 });

  const raw = await request.text();
  let event: RecurrenteEvent;
  try {
    new Webhook(secret).verify(raw, {
      "svix-id": request.headers.get("svix-id") ?? "",
      "svix-timestamp": request.headers.get("svix-timestamp") ?? "",
      "svix-signature": request.headers.get("svix-signature") ?? "",
    });
    event = JSON.parse(raw) as RecurrenteEvent;
  } catch {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }

  const type = event.event_type ?? "";
  try {
    if (type === "intent.succeeded") {
      // First payment (matched by the checkout we created) or a renewal (matched by the subscription)
      await applyBilling({ checkoutId: event.checkout?.id, subscriptionId: event.subscription?.id, status: "active", paid: true });
    } else if (type.startsWith("subscription.") && type !== "subscription.create") {
      const status = type === "subscription.cancel" ? "cancelled" : type === "subscription.past_due" ? "past_due" : mapStatus(event.status);
      const subscriptionId = event.subscription?.id ?? event.id; // subscription events carry the subscription itself
      if (status && subscriptionId) {
        const update = { subscriptionId, status, cancelAtPeriodEnd: event.cancel_at_period_end ?? null };
        const found = await applyBilling(update);
        if (!found) {
          // The first payment event can arrive later than this one: find the checkout through the subscription
          const sub = await recurrente<{ checkout?: Id }>(`/subscriptions/${encodeURIComponent(subscriptionId)}`);
          if (sub.ok && sub.data.checkout?.id) await applyBilling({ ...update, checkoutId: sub.data.checkout.id });
        }
      }
    }
  } catch (err) {
    console.error("recurrente webhook failed", type, err);
    return NextResponse.json({ error: "failed" }, { status: 500 }); // Recurrente retries later
  }
  return NextResponse.json({ ok: true });
}
