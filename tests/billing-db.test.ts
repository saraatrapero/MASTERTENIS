import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import Stripe from "stripe"
import { beforeAll, describe, expect, it } from "vitest"
import { syncFromEvent, type ProfilePatch } from "@/server/billing"

const A = "00000000-0000-4000-8000-00000000000a"
const B = "00000000-0000-4000-8000-00000000000b"

describe("base de datos (Postgres real, en memoria)", () => {
  const db = new PGlite()
  const as = async (user: string, sql: string) => {
    await db.exec(`set role authenticated; set request.jwt.sub = '${user}'`)
    try { return await db.query<Record<string, unknown>>(sql) } finally { await db.exec("reset role") }
  }
  beforeAll(async () => {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
      grant usage on schema auth, public to anon, authenticated, service_role;`)
    await db.exec(readFileSync("supabase/migrations/0001_inicial.sql", "utf8"))
    await db.exec(`insert into auth.users values ('${A}'), ('${B}')`)
  })
  it("crea el perfil gratuito al registrarse", async () => expect((await as(A, "select plan from public.profiles")).rows).toEqual([{ plan: "free" }]))
  it("nadie puede ponerse Pro a sí mismo", async () => {
    await expect(as(A, "update public.profiles set plan = 'pro'")).rejects.toThrow(/permission denied/)
    await expect(as(A, `insert into public.profiles (id, plan) values ('${A}', 'pro')`)).rejects.toThrow(/permission denied/)
  })
  it("cada cual ve y toca solo sus apuestas", async () => {
    await as(A, "insert into public.bets (match, pick, odds, stake) values ('m', 'p', 1.9, 10)")
    expect((await as(B, "select * from public.bets")).rows).toHaveLength(0)
    expect((await as(B, "delete from public.bets returning id")).rows).toHaveLength(0)
    expect((await as(A, "select * from public.bets")).rows).toHaveLength(1)
    await expect(as(B, `insert into public.bets (user_id, match, pick, odds, stake) values ('${A}', 'm', 'p', 1.9, 10)`)).rejects.toThrow(/row-level security/)
  })
  it("rechaza cuotas imposibles", async () => { await expect(as(A, "insert into public.bets (match, pick, odds, stake) values ('m', 'p', 1, 10)")).rejects.toThrow(/check/) })
  it("no borra la cuenta con una suscripción viva; después sí, con sus datos", async () => {
    await db.exec(`update public.profiles set subscription_status = 'active' where id = '${A}'`)
    await expect(as(A, "select public.delete_my_account()")).rejects.toThrow(/Cancela/)
    await db.exec(`update public.profiles set subscription_status = 'canceled' where id = '${A}'`)
    await as(A, "select public.delete_my_account()")
    expect((await db.query("select * from public.bets")).rows).toHaveLength(0)
    expect((await db.query("select id from auth.users")).rows).toEqual([{ id: B }])
  })
})

describe("avisos de Stripe", () => {
  const stripe = new Stripe("sk_test_x")
  const body = JSON.stringify({ id: "evt", object: "event", type: "customer.subscription.updated", data: { object: { id: "sub_1", status: "active" } } })
  it("acepta la firma buena y rechaza la mala o el cuerpo cambiado", async () => {
    const header = stripe.webhooks.generateTestHeaderString({ payload: body, secret: "whsec_a" })
    expect((await stripe.webhooks.constructEventAsync(body, header, "whsec_a")).id).toBe("evt")
    await expect(stripe.webhooks.constructEventAsync(body, header, "whsec_b")).rejects.toThrow()
    await expect(stripe.webhooks.constructEventAsync(body + " ", header, "whsec_a")).rejects.toThrow()
  })
  const sync = async (status: string, metadata: Record<string, string> = { user_id: A }, type = "customer.subscription.updated") => {
    const saved: [string, ProfilePatch][] = []
    const ev = { ...JSON.parse(body), type }
    const r = await syncFromEvent(ev, { subscription: async (id) => ({ id, status, customer: "cus_1", metadata }) as never }, async (u, p) => { saved.push([u, p]) })
    return { r, saved }
  }
  it("manda el estado actual de Stripe, no el del aviso", async () => {
    // El aviso dice «active», pero Stripe ya la da por cancelada.
    expect((await sync("canceled")).saved[0][1].plan).toBe("free")
    expect((await sync("active")).saved[0]).toMatchObject([A, { plan: "pro", stripe_customer_id: "cus_1" }])
    expect((await sync("past_due")).saved[0][1].plan).toBe("free")
  })
  it("ignora lo que no es suyo", async () => {
    expect((await sync("active", {})).r).toBe("ignorado")
    expect((await sync("active", undefined, "invoice.paid")).r).toBe("ignorado")
  })
})
