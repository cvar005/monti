import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut, startCheckout } from "@/app/actions";
import { requireProfile } from "@/lib/data";
import { getT } from "@/lib/lang";
import { isTrialing, PLANS, trialDaysLeft, YEARLY_SAVINGS } from "@/lib/pricing";
import { Logo } from "@/components/Icons";
import LangSwitch from "@/components/LangSwitch";

export default async function SubscribePage({ searchParams }: PageProps<"/suscripcion">) {
  const { t } = await getT();
  const { error, estado } = await searchParams;
  const { profile } = await requireProfile(false, true);
  if (profile.plan === "guest") redirect("/metas");
  if (profile.subscription_status === "active" || profile.subscription_status === "past_due") redirect("/ajustes");

  const trialing = isTrialing(profile);
  const ended = profile.subscription_status === "cancelled";
  const intro = trialing
    ? t("Te quedan {n} días de prueba gratis.", { n: trialDaysLeft(profile) })
    : ended
      ? t("Tu suscripción terminó. Vuelve cuando quieras.")
      : profile.trial_ends_at
        ? t("Tu prueba gratis terminó. Suscríbete para seguir usando Monti.")
        : t("Suscríbete para empezar a usar Monti.");

  return (
    <main className="center-page welcome" style={{ justifyContent: "space-between" }}>
      <div style={{ display: "grid", gap: 16, paddingTop: 24 }}>
        <div className="row"><Logo size={56} color="#fff" /><LangSwitch onDark /></div>
        <h1>{t("Activa tu membresía")}</h1>
        <p>{intro}</p>
      </div>

      <div style={{ display: "grid", gap: 12 }}>
        {estado === "pendiente" && (
          <div className="notice warn" role="status">
            {t("Estamos confirmando tu pago. Si ya pagaste, revisa de nuevo en un minuto.")}{" "}
            <Link href="/suscripcion/volver"><b>{t("Revisar ahora")}</b></Link>
          </div>
        )}
        {error === "config" && <div className="notice bad">{t("El cobro todavía no está disponible. Intenta más tarde.")}</div>}
        {error === "checkout" && <div className="notice bad">{t("No pudimos abrir el pago. Intenta de nuevo.")}</div>}

        <div className="card" style={{ color: "var(--ink)" }}>
          <b style={{ fontSize: 17 }}>⛰️ {t("Miembro fundador")}</b>
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4, fontSize: 14 }}>
            <li>{t("Gastos con foto del recibo")}</li>
            <li>{t("Presupuesto con alertas")}</li>
            <li>{t("Metas con plan semanal y metas compartidas")}</li>
          </ul>
          <form action={startCheckout}>
            <input type="hidden" name="interval" value="year" />
            <button className="btn" type="submit">
              {t("Anual")}: Q{PLANS.year.amount} {t("al año")}
              <span style={{ display: "block", fontSize: 12, fontWeight: 600, opacity: 0.85 }}>{t("Ahorras Q{n} al año", { n: YEARLY_SAVINGS })}</span>
            </button>
          </form>
          <form action={startCheckout}>
            <input type="hidden" name="interval" value="month" />
            <button className="btn alt" type="submit">{t("Mensual")}: Q{PLANS.month.amount} {t("al mes")}</button>
          </form>
          <p className="small">{t("Pago seguro con tarjeta a través de Recurrente. Cancelas cuando quieras desde Ajustes.")}</p>
        </div>

        {trialing && <Link className="btn mint" href="/">{t("Seguir probando")}</Link>}
        <form action={signOut} style={{ textAlign: "center" }}>
          <button className="link" type="submit" style={{ color: "#fff" }}>{t("Cerrar sesión")}</button>
        </form>
      </div>
    </main>
  );
}
