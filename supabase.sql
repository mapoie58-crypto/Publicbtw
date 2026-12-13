create table accounts (discord_id text primary key, roblox_id bigint unique not null, roblox_name text not null,
  number text unique not null, banned boolean not null default false, created_at timestamptz default now());
create table contacts (id bigint generated always as identity primary key,
  owner text not null references accounts on delete cascade, name text not null, number text not null);
create table apps (id text primary key, enabled boolean not null default true);
insert into apps (id) values ('contacts'), ('phone');
create table logs (id bigint generated always as identity primary key, staff text, action text, target text, at timestamptz default now());
-- RLS sans aucune règle : seul le serveur du site peut lire et écrire.
alter table accounts enable row level security;
alter table contacts enable row level security;
alter table apps enable row level security;
alter table logs enable row level security;
