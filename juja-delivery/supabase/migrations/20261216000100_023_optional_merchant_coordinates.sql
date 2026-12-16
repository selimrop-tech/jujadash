-- Merchant applications only need a human-readable Juja location.
-- Coordinates can be added later by an admin if map-based routing is introduced.
alter table public.merchants
  alter column lat drop not null,
  alter column lng drop not null;
