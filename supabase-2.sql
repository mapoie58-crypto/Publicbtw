create table calls (id bigint generated always as identity primary key,
  caller text not null references accounts on delete cascade, callee text not null references accounts on delete cascade,
  voice boolean not null, status text not null default 'ringing', offer text, answer text, created_at timestamptz default now());
create table messages (id bigint generated always as identity primary key, call_id bigint not null references calls on delete cascade,
  sender text not null, body text not null, at timestamptz default now());
create table reports (id bigint generated always as identity primary key, call_id bigint not null references calls on delete cascade,
  reporter text not null, reason text not null, done boolean not null default false, unique (call_id, reporter));
create table hits (who text not null, at timestamptz not null default now());
create index on hits (who, at);
alter table calls enable row level security;
alter table messages enable row level security;
alter table reports enable row level security;
alter table hits enable row level security;
