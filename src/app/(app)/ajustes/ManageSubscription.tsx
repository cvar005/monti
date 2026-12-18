"use client";

import { useState, useTransition } from "react";
import { cancelSubscription, resumeSubscription } from "@/app/actions";
import { useT } from "@/components/LangProvider";

/** Cancel (two taps) or reactivate the membership. Access lasts until the paid period ends. */
export default function ManageSubscription({ cancelAtPeriodEnd }: { cancelAtPeriodEnd: boolean }) {
  const t = useT();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function run(action: () => Promise<{ error: string } | { ok: boolean }>) {
    setError("");
    start(async () => {
      const res = await action();
      if ("error" in res) setError(res.error);
      setConfirm(false);
    });
  }

  return (
    <>
      {error && <div className="notice bad" role="status">{error}</div>}
      {cancelAtPeriodEnd ? (
        <button className="btn alt" type="button" disabled={pending} onClick={() => run(resumeSubscription)}>
          {t("Reactivar mi membresía")}
        </button>
      ) : (
        <button className="btn danger" type="button" disabled={pending} onClick={() => (confirm ? run(cancelSubscription) : setConfirm(true))}>
          {confirm ? t("Toca otra vez para cancelar") : t("Cancelar membresía")}
        </button>
      )}
    </>
  );
}
