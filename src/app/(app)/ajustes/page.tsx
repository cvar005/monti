import Link from "next/link";
import { requireProfile } from "@/lib/data";
import { category } from "@/lib/monti";
import { activateFullApp, deleteRule, signOut, updateProfile } from "@/app/actions";
import { IconBack } from "@/components/Icons";
import LangSwitch from "@/components/LangSwitch";
import ManageSubscription from "./ManageSubscription";
import { isTrialing, PLANS, trialDaysLeft } from "@/lib/pricing";
import { getT } from "@/lib/lang";

export default async function SettingsPage() {
  const { t } = await getT();
  const { supabase, user, profile } = await requireProfile();
  const { data: rules } = await supabase.from("rules").select("id, match, category").order("created_at");

  return (
    <>
      <div className="hdr">
        <Link className="ibtn" href={profile.plan === "guest" ? "/metas" : "/"} aria-label={t("Atrás")}><IconBack /></Link>
        <span className="title">{t("Ajustes")}</span>
        <span style={{ width: 40 }} />
      </div>

      <div className="card" style={{ justifyItems: "center", textAlign: "center" }}>
        <span className="avatar" style={{ width: 64, height: 64, fontSize: 26 }}>{(profile.name || "M").charAt(0).toUpperCase()}</span>
        <b style={{ fontSize: 18 }}>{profile.name}</b>
        <span className="small">{user.email}</span>
        <span className="pill good">{profile.plan === "guest" ? `👥 ${t("Invitado a metas")}` : `⛰️ ${t("Miembro fundador")}`}</span>
      </div>

      {profile.plan !== "guest" && profile.subscription_status !== "none" && profile.subscription_status !== "cancelled" && (
        <div className="card">
          <div className="row">
            <b>{t("Membresía")}</b>
            <span className={`pill ${profile.subscription_status === "past_due" ? "warn" : "good"}`}>
              {profile.subscription_status === "past_due" ? t("Pago pendiente") : t("Activa")}
            </span>
          </div>
          <p className="small">
            {profile.billing_interval === "year"
              ? t("Plan anual: Q{n} al año.", { n: PLANS.year.amount })
              : t("Plan mensual: Q{n} al mes.", { n: PLANS.month.amount })}
          </p>
          {profile.subscription_status === "past_due" && (
            <div className="notice warn">{t("No pudimos cobrar tu tarjeta. Recurrente lo intentará de nuevo; si sigue fallando, la membresía se cancela.")}</div>
          )}
          {profile.cancel_at_period_end && (
            <div className="notice warn">{t("Tu membresía no se renovará. Sigues con acceso hasta que termine el periodo pagado.")}</div>
          )}
          <ManageSubscription cancelAtPeriodEnd={profile.cancel_at_period_end} />
        </div>
      )}

      {isTrialing(profile) && (
        <div className="card">
          <b>{t("Prueba gratis")}</b>
          <p className="small">{t("Te quedan {n} días de prueba gratis.", { n: trialDaysLeft(profile) })}</p>
          <Link className="btn" href="/suscripcion">{t("Suscribirme")}</Link>
        </div>
      )}

      {profile.plan === "guest" && (
        <form action={activateFullApp} className="card">
          <b>{t("Usa todo Monti")}</b>
          <p className="small">{t("Gastos con foto, presupuesto con alertas y tus propias metas. Tus metas compartidas se quedan igual.")}</p>
          <button className="btn" type="submit">{t("Activar Monti completo")}</button>
        </form>
      )}

      <div className="card">
        <div className="field">
          <span>{t("Idioma")}</span>
          <LangSwitch />
        </div>
      </div>

      <form action={updateProfile} className="card">
        <div className="field">
          <label htmlFor="name">{t("Nombre")}</label>
          <input id="name" name="name" className="inp" defaultValue={profile.name} />
        </div>
        <div className="field">
          <label htmlFor="currency">{t("Moneda")}</label>
          <select id="currency" name="currency" className="inp" defaultValue={profile.currency}>
            <option value="GTQ">{t("Quetzales (Q)")}</option>
            <option value="USD">{t("Dólares ($)")}</option>
          </select>
          <span className="small">{t("Cambiar la moneda no convierte los montos que ya registraste.")}</span>
        </div>
        <button className="btn alt" type="submit">{t("Guardar")}</button>
      </form>

      {profile.plan !== "guest" && <div className="card flat">
        <div className="label" style={{ paddingTop: 12 }}>{t("Reglas de categoría")}</div>
        <p className="small" style={{ paddingBottom: 8 }}>{t("Cuando la tienda contiene el texto, Monti la pone en esa categoría. Créalas desde un gasto en Gastos.")}</p>
        {(rules ?? []).length === 0 && <div className="empty">{t("Aún no hay reglas.")}</div>}
        {(rules ?? []).map((r) => (
          <div key={r.id} className="tx">
            <span className="l">
              <span className="ci" style={{ background: category(r.category).bg }}>{category(r.category).icon}</span>
              <div><b>&ldquo;{r.match}&rdquo;</b><span className="small">→ {t(category(r.category).label)}</span></div>
            </span>
            <form action={deleteRule.bind(null, r.id)}><button className="link" type="submit" style={{ color: "var(--bad)" }}>{t("Quitar")}</button></form>
          </div>
        ))}
      </div>}

      <form action={signOut}><button className="btn danger" type="submit">{t("Cerrar sesión")}</button></form>
    </>
  );
}
