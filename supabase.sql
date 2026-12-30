-- Jalankan sekali di Supabase: SQL Editor -> New query -> tempel semua -> Run.
create table if not exists rooms (
  slot text primary key check (slot in ('a','b')),
  write_hash text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists replies (
  id bigint generated always as identity primary key,
  body text not null check (length(body) < 8000),
  created_at timestamptz not null default now()
);
alter table rooms enable row level security;
alter table replies enable row level security;

create or replace function get_rooms()
returns table (slot text, payload jsonb, updated_at timestamptz)
language sql security definer set search_path = public as
$$ select slot, payload, updated_at from rooms $$;

create or replace function save_room(p_slot text, p_token text, p_payload jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare h text := encode(sha256(convert_to(p_token,'utf8')),'hex');
begin
  if now() >= timestamptz '2027-01-01 00:00:00+07' then raise exception 'SUDAH_DIBUKA'; end if;
  insert into rooms as r (slot, write_hash, payload) values (p_slot, h, p_payload)
  on conflict (slot) do update set payload = excluded.payload, updated_at = now()
  where r.write_hash = excluded.write_hash;
  if not found then raise exception 'SANDI_SALAH'; end if;
end $$;

grant execute on function get_rooms(), save_room(text,text,jsonb) to anon;
grant select, insert on replies to anon;
drop policy if exists baca_balasan on replies;
create policy baca_balasan on replies for select to anon using (true);
drop policy if exists kirim_balasan on replies;
create policy kirim_balasan on replies for insert to anon with check (true);

-- Tempat foto/video/suara (semuanya sudah terenkripsi sebelum diunggah)
insert into storage.buckets (id, name, public) values ('media','media',true)
on conflict (id) do nothing;
drop policy if exists unggah_media on storage.objects;
create policy unggah_media on storage.objects for insert to anon with check (bucket_id = 'media');
