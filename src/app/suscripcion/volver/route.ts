import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { applyBilling, recurrente } from "@/lib/billing";

/** Where Recurrente sends people after paying. Confirms the payment right away so they do not wait for the webhook. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const { data: row } = await supabase
    .from("billing_checkouts")
    .select("checkout_id")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let paid = false;
  if (row) {
    const res = await recurrente<{ status?: string }>(`/checkouts/${encodeURIComponent(row.checkout_id)}`);
    if (res.ok && res.data.status === "paid") {
      paid = await applyBilling({ checkoutId: row.checkout_id, status: "active", paid: true });
    }
  }
  return NextResponse.redirect(new URL(paid ? "/?suscrito=1" : "/suscripcion?estado=pendiente", request.url));
}
