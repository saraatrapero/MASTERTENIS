create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  stripe_customer_id text unique,
  stripe_subscription_id text,
  subscription_status text,
  updated_at timestamptz not null default now()
);

create table public.bets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  placed_at timestamptz not null default now(),
  match text not null check (char_length(match) between 1 and 200),
  pick text not null check (char_length(pick) between 1 and 120),
  odds numeric not null check (odds > 1 and odds < 1000),
  stake numeric not null check (stake > 0 and stake < 1000000),
  closing_odds numeric check (closing_odds > 1 and closing_odds < 1000),
  result text not null default 'pendiente' check (result in ('pendiente', 'ganada', 'perdida', 'nula'))
);
create index bets_user on public.bets (user_id, placed_at desc);

alter table public.profiles enable row level security;
alter table public.bets enable row level security;

-- El plan solo lo cambia el servidor al recibir el aviso de Stripe: aquí no hay
-- permiso de escritura para el usuario, o podría darse de alta gratis.
revoke all on public.profiles, public.bets from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.bets to authenticated;
grant all on public.profiles, public.bets to service_role;

create policy "ver mi perfil" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "mis apuestas" on public.bets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.on_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
revoke execute on function public.on_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.on_new_user();

-- Borrado de cuenta. Se niega con una suscripción viva para que nadie se quede
-- pagando una cuenta que ya no existe.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  if exists (select 1 from public.profiles where id = auth.uid()
             and subscription_status in ('active', 'trialing', 'past_due', 'unpaid', 'paused', 'incomplete')) then
    raise exception 'Cancela antes la suscripción';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
