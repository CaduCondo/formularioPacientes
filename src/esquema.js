// Tabelas. Pode rodar várias vezes sem efeito. Mudança futura: acrescentar "alter table ... if not exists" no fim.
// RLS ligado sem nenhuma política: só o dono (a aplicação) enxerga, mesmo se o banco tiver uma API pública na frente.
export const ESQUEMA = `
create table if not exists pacientes (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  nome text not null,
  email text not null,
  telefone text not null,
  busca text not null,
  cadastro jsonb not null,
  triagem jsonb,
  triagem_pulada boolean not null default false,
  criado_em timestamptz not null default now(),
  finalizado_em timestamptz,
  email_enviado_em timestamptz,
  pagamento text not null default 'pendente' check (pagamento in ('pendente', 'pago')),
  pago_em timestamptz,
  pago_via text,
  square_pedido text unique,
  square_link text,
  square_pagamento text
);
create index if not exists pacientes_criado on pacientes (criado_em desc);
create table if not exists sessoes (
  token_hash text primary key,
  usuario text not null,
  expira_em timestamptz not null
);
create table if not exists tentativas (
  chave text not null,
  em timestamptz not null default now()
);
create index if not exists tentativas_chave on tentativas (chave, em);
create table if not exists acessos (
  id bigint generated always as identity primary key,
  usuario text not null,
  paciente_id uuid not null,
  acao text not null,
  em timestamptz not null default now()
);
create table if not exists destinatarios (
  email text primary key,
  criado_em timestamptz not null default clock_timestamp()
);
create table if not exists formas_pagamento (
  id text primary key,
  ativa boolean not null
);
create table if not exists usuarios (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  usuario text not null unique,
  senha_hash text not null,
  criado_em timestamptz not null default now()
);
alter table usuarios add column if not exists email text unique;
alter table usuarios add column if not exists admin boolean not null default false;
alter table usuarios add column if not exists cpf text unique;
create table if not exists redefinicoes (
  token_hash text primary key,
  usuario_id uuid not null references usuarios (id) on delete cascade,
  expira_em timestamptz not null
);
alter table redefinicoes enable row level security;
alter table sessoes add column if not exists usuario_id uuid references usuarios (id) on delete cascade;
alter table acessos alter column paciente_id drop not null;
alter table pacientes add column if not exists idioma text not null default 'pt';
alter table usuarios enable row level security;
alter table destinatarios enable row level security;
alter table formas_pagamento enable row level security;
alter table pacientes enable row level security;
alter table sessoes enable row level security;
alter table tentativas enable row level security;
alter table acessos enable row level security;
`;
