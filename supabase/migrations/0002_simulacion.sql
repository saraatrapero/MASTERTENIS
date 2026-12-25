-- Apuestas simuladas. Solo el servidor lee y escribe: las que aún no han
-- empezado son contenido de pago.
create table public.paper_bets (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique, -- una por partido: repetir la pasada no duplica
  sport_key text not null,
  tour text not null,
  tournament text not null,
  home text not null,
  away text not null,
  side text not null check (side in ('home', 'away')),
  book text not null,
  title text not null,
  odds numeric not null check (odds > 1),
  net_odds numeric not null check (net_odds > 1),
  prob numeric not null check (prob > 0 and prob < 1),
  ev numeric not null,
  stake numeric not null check (stake >= 0),
  verified boolean not null,
  blocked_by text[] not null default '{}',
  starts_at timestamptz not null,
  created_at timestamptz not null default now(),
  close_prob numeric check (close_prob > 0 and close_prob < 1),
  close_at timestamptz,
  result text not null default 'pendiente' check (result in ('pendiente', 'ganada', 'perdida', 'nula')),
  settled_at timestamptz
);
create index paper_bets_open on public.paper_bets (starts_at) where result = 'pendiente';

-- Lo que se predijo no se puede retocar después, ni borrar para mejorar el historial.
create function public.paper_bets_freeze() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'El historial no se borra'; end if;
  if (new.event_id, new.side, new.book, new.odds, new.net_odds, new.prob, new.ev, new.stake, new.verified, new.blocked_by, new.created_at)
     is distinct from
     (old.event_id, old.side, old.book, old.odds, old.net_odds, old.prob, old.ev, old.stake, old.verified, old.blocked_by, old.created_at)
  then raise exception 'La predicción no se modifica'; end if;
  return new;
end $$;
create trigger paper_bets_freeze before update or delete on public.paper_bets for each row execute function public.paper_bets_freeze();

create table public.odds_snapshots (
  sport_key text primary key,
  matches jsonb not null,
  fetched_at timestamptz not null
);
create table public.odds_queries (
  id bigint generated always as identity primary key,
  sport_key text not null,
  kind text not null check (kind in ('descubrir', 'cierre', 'resultado')),
  credits int not null,
  at timestamptz not null default now()
);
create index odds_queries_at on public.odds_queries (at);
create table public.paper_state (
  id int primary key default 1 check (id = 1),
  evaluation jsonb,
  last_run jsonb,
  updated_at timestamptz not null default now()
);

alter table public.paper_bets enable row level security;
alter table public.odds_snapshots enable row level security;
alter table public.odds_queries enable row level security;
alter table public.paper_state enable row level security;
revoke all on public.paper_bets, public.odds_snapshots, public.odds_queries, public.paper_state from anon, authenticated;
grant all on public.paper_bets, public.odds_snapshots, public.odds_queries, public.paper_state to service_role;
