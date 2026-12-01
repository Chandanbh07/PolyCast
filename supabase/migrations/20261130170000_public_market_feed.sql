begin;

-- This migration targets a Supabase staging database with the Prisma schema applied.
revoke all on table public."Market", public."User", public."Position",
  public."OrderHistory", public."Comment" from public, anon, authenticated;

create function public.polycast_quote_levels(book jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
begin
  -- The current writer can store either a JSONB object or a JSON-encoded string.
  if pg_catalog.jsonb_typeof(book) = 'string' then
    begin
      book := (book #>> '{}')::jsonb;
    exception when invalid_text_representation then
      return '{}'::jsonb;
    end;
  end if;

  if pg_catalog.jsonb_typeof(book) is distinct from 'object' then
    return '{}'::jsonb;
  end if;

  return (
    select coalesce(
      pg_catalog.jsonb_object_agg(
        price, pg_catalog.jsonb_build_object('availableQty', level -> 'availableQty', 'orders', '[]'::jsonb)
      ),
      '{}'::jsonb
    )
    from pg_catalog.jsonb_each(book) as entry(price, level)
    where price ~ '^(100|[1-9]?[0-9])$'
      and pg_catalog.jsonb_typeof(level -> 'availableQty') = 'number'
  );
end;
$$;

revoke all on function public.polycast_quote_levels(jsonb) from public, anon, authenticated;

create function public.polycast_market_snapshot()
returns table (
  id text,
  title text,
  description text,
  "resolutionDescription" text,
  "yesOrderbook" jsonb,
  "noOrderbook" jsonb,
  "totalQty" integer,
  resolution text,
  category text,
  "endDate" timestamp with time zone,
  trending boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select market.id, market.title, market.description, market."resolutionDescription",
    public.polycast_quote_levels(market."yesOrderbook"),
    public.polycast_quote_levels(market."noOrderbook"),
    market."totalQty", market.resolution::text, market.category::text,
    market."endDate" at time zone 'UTC', market.trending
  from public."Market" as market;
$$;

revoke all on function public.polycast_market_snapshot() from public, anon, authenticated;
grant execute on function public.polycast_market_snapshot() to anon, authenticated;

create function public.polycast_notify_market_feed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Broadcast a refresh signal only. Market data comes from the filtered RPC.
  perform realtime.send('{}'::jsonb, 'market-change', 'polycast-market-feed', false);
  return null;
exception when others then
  -- A Realtime failure must never roll back a trade.
  raise warning 'PolyCast market feed broadcast failed (SQLSTATE %)', sqlstate;
  return null;
end;
$$;

revoke all on function public.polycast_notify_market_feed() from public, anon, authenticated;

create trigger polycast_market_feed_changed
after insert or update or delete on public."Market"
for each statement execute function public.polycast_notify_market_feed();

commit;
