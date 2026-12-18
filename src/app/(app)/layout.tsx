import Tabs from "@/components/Tabs";
import InstallNudge from "@/components/InstallNudge";
import Link from "next/link";
import { requireProfile } from "@/lib/data";
import { getT } from "@/lib/lang";
import { isTrialing, trialDaysLeft } from "@/lib/pricing";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { t } = await getT();
  const { profile } = await requireProfile();
  const daysLeft = trialDaysLeft(profile);
  const showTrial = isTrialing(profile) && daysLeft <= 14;
  return (
    <div className="shell">
      <main className="page">
        {showTrial && (
          <Link href="/suscripcion" className="notice warn" style={{ display: "block" }}>
            {t("Te quedan {n} días de prueba gratis.", { n: daysLeft })} <b>{t("Suscribirme")} ›</b>
          </Link>
        )}
        <InstallNudge />
        {children}
      </main>
      <Tabs guest={profile.plan === "guest"} />
    </div>
  );
}
