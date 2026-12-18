// One-time Recurrente setup. Reads RECURRENTE_SECRET_KEY from .env.local and writes the ids it creates back into
// .env.local, so no secret is ever printed.
//
//   node --env-file=.env.local scripts/recurrente-setup.mts check
//   node --env-file=.env.local scripts/recurrente-setup.mts products
//   node --env-file=.env.local scripts/recurrente-setup.mts webhook https://monti-mu.vercel.app/api/webhooks/recurrente
//
// Sandbox keys (sk_test_...) and live keys (sk_live_...) are separate worlds: run `products` and `webhook` again after switching keys.
import fs from "node:fs";
import { PLANS } from "../src/lib/pricing.ts";

const API = "https://app.recurrente.com/api";
const ENV_FILE = ".env.local";
const key = process.env.RECURRENTE_SECRET_KEY;
if (!key) {
  console.error("Falta RECURRENTE_SECRET_KEY en .env.local");
  process.exitCode = 1;
  throw new Error("missing key");
}

// process.exit() right after fetch can crash Node on Windows, so failures set exitCode and stop with this error instead
class Stop extends Error {}
function fail(message: string): never {
  console.error(message);
  process.exitCode = 1;
  throw new Stop(message);
}

async function call(path: string, method = "GET", body?: unknown) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { "X-SECRET-KEY": key!, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as {
    environment?: string;
    prices?: { id?: string }[];
    signingSecret?: string;
    signing_secret?: string;
  };
  return { ok: res.ok, status: res.status, data };
}

function setEnv(name: string, value: string) {
  let text = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8") : "";
  const line = `${name}=${value}`;
  const re = new RegExp(`^${name}=.*$`, "m");
  text = re.test(text) ? text.replace(re, line) : `${text}${text && !text.endsWith("\n") ? "\n" : ""}${line}\n`;
  fs.writeFileSync(ENV_FILE, text);
}

const [cmd, arg] = process.argv.slice(2);

if (cmd === "check") {
  const r = await call("/test");
  if (!r.ok) fail(`La llave no funcionó (HTTP ${r.status}).`);
  console.log(`Llave válida. Ambiente: ${r.data.environment ?? "?"}`);
}

if (cmd === "products") {
  for (const [interval, plan, envName] of [
    ["month", PLANS.month, "RECURRENTE_PRICE_MONTHLY"],
    ["year", PLANS.year, "RECURRENTE_PRICE_YEARLY"],
  ] as const) {
    if (process.env[envName] && !process.argv.includes("--force")) {
      console.log(`${envName} ya existe, lo dejo igual (usa --force para crear otro).`);
      continue;
    }
    const r = await call("/products", "POST", {
      product: {
        name: `Monti Fundador (${plan.label.toLowerCase()})`,
        prices_attributes: [{ amount_in_cents: plan.amount * 100, currency: "GTQ", charge_type: "recurring", billing_interval: interval, billing_interval_count: 1 }],
      },
    });
    const priceId = r.data.prices?.[0]?.id;
    if (!r.ok || !priceId) {
      fail(`No se pudo crear el producto ${interval} (HTTP ${r.status}): ${JSON.stringify(r.data).slice(0, 300)}`);
    }
    setEnv(envName, priceId);
    console.log(`Creado ${plan.label}: Q${plan.amount} -> ${envName} guardado en ${ENV_FILE}`);
  }
}

if (cmd === "webhook") {
  if (!arg?.startsWith("https://")) {
    fail("Pasa la URL pública completa, por ejemplo https://monti-mu.vercel.app/api/webhooks/recurrente");
  }
  const r = await call("/webhook_endpoints", "POST", { url: arg, description: "Monti" });
  const secret = r.data.signingSecret ?? r.data.signing_secret;
  if (!r.ok || !secret) {
    fail(`No se pudo registrar el webhook (HTTP ${r.status}): ${JSON.stringify({ ...r.data, signingSecret: undefined, signing_secret: undefined }).slice(0, 300)}`);
  }
  setEnv("RECURRENTE_WEBHOOK_SECRET", secret);
  console.log(`Webhook registrado en ${arg}. RECURRENTE_WEBHOOK_SECRET guardado en ${ENV_FILE}.`);
}

if (!["check", "products", "webhook"].includes(cmd ?? "")) {
  console.log("Uso: check | products | webhook <url>");
}
