create table if not exists utilizador (
  id uuid primary key,
  nome text not null,
  telefone text unique,
  email text unique,
  pin_hash text not null,
  papel text not null default 'participante' check (papel in ('participante', 'coordenacao')),
  categoria text not null,
  especialidade text,
  anos_experiencia int,
  provincia text not null,
  municipio text,
  unidade text not null,
  nivel_atencao text not null,
  atende_doentes boolean not null,
  doentes_semana text,
  condicoes text[] not null default '{}',
  formacao_pen boolean not null default false,
  convite text,
  aviso_versao text not null,
  aviso_aceite_em timestamptz not null default now(),
  activo boolean not null default true,
  sessao_versao int not null default 1,
  pin_provisorio boolean not null default false,
  tentativas int not null default 0,
  bloqueado_ate timestamptz,
  criado_em timestamptz not null default now(),
  check (telefone is not null or email is not null)
);

create table if not exists evento (
  id uuid primary key,
  utilizador_id uuid not null references utilizador (id),
  tipo text not null,
  pagina text,
  detalhe jsonb not null default '{}',
  duracao_s int not null default 0,
  sem_rede boolean not null default false,
  instalada boolean not null default false,
  aparelho uuid,
  ocorrido_em timestamptz not null,
  desvio_relogio_s int not null default 0,
  recebido_em timestamptz not null default now()
);
create index if not exists evento_utilizador_idx on evento (utilizador_id, ocorrido_em);
create index if not exists evento_tipo_idx on evento (tipo, ocorrido_em);
