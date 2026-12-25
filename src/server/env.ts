import "server-only"

const v = (k: string) => process.env[k]?.trim() || null

export const env = {
  oddsKey: v("ODDS_API_KEY"),
  oddsTtl: Math.max(60, Number(v("ODDS_TTL")) || 21_600),
  verifiedBooks: (v("VERIFIED_BOOKS") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || null,
  supabaseAnon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || null,
  serviceRole: v("SUPABASE_SERVICE_ROLE_KEY"),
  stripeKey: v("STRIPE_SECRET_KEY"),
  webhookSecret: v("STRIPE_WEBHOOK_SECRET"),
  priceId: v("STRIPE_PRICE_ID"),
  cronSecret: v("CRON_SECRET"),
  creditCap: Math.max(1, Number(v("ODDS_MONTHLY_CREDITS")) || 480),
  discoverHours: Math.max(1, Number(v("DISCOVER_HOURS")) || 12),
  owners: (v("OWNER_EMAILS") ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean),
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000").replace(/\/$/, ""),
}
export const authReady = !!(env.supabaseUrl && env.supabaseAnon)
export const billingReady = !!(authReady && env.serviceRole && env.stripeKey && env.webhookSecret && env.priceId)
export const paperReady = !!(env.supabaseUrl && env.serviceRole && env.oddsKey && env.cronSecret)
