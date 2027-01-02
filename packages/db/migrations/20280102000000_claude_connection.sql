-- RP-1331: a Member allows Claude, and Claude gets its token (OAuth 2.1, authorization code with
-- PKCE; spec RP-1328 "Sign-in (OAuth)", ADR 0032). The api's side is apps/api/src/claude/.
--
-- * Claude registers (claude_client), sends the Member's browser with a request
--   (claude_authorization), and the Member allows or refuses it. An allowed request gives a code,
--   and the code, once, a Claude Connection (claude_connection) with its first two tokens.
-- * Requests, confirmations, codes and tokens are random and stored only as SHA-256s.
-- * A refresh token is replaced at each use. A replaced one still works for a short window, for a
--   request Claude retried; after it, its use ends the connection. So does a second use of a code.
-- * Every token is bound to the MCP address (resource) it was asked for, to its client and, through
--   its connection, to its Member, who must be active at every use.
-- No table here is granted to the app role or to rabaed_admin; the api goes through the SECURITY
-- DEFINER functions below.

-- A registration of Claude (RFC 7591). Claude makes a new one for every fresh connection, so one
-- that never led to a connection is deleted (app.register_claude_client). It holds nothing the
-- caller sent: the only callback and the only way to authenticate are Rabaed's own.
create table claude_client (
  id uuid primary key default gen_random_uuid(),
  registered_at timestamptz not null
);
create index claude_client_registered_at_idx on claude_client (registered_at);

-- A Member's permission for Claude to read Rabaed as them.
create table claude_connection (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references member (id),
  client_id uuid not null references claude_client (id),
  -- The MCP address its tokens are for.
  resource text not null,
  connected_at timestamptz not null,
  ended_at timestamptz,
  end_reason text check (end_reason in ('code_reused', 'refresh_token_reused')),
  check ((ended_at is null) = (end_reason is null))
);
create index claude_connection_member_id_idx on claude_connection (member_id);
create index claude_connection_client_id_idx on claude_connection (client_id);

-- A request for permission, the Member's answer and the code it gave.
create table claude_authorization (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references claude_client (id) on delete cascade,
  request_hash bytea not null unique check (length(request_hash) = 32),
  -- PKCE S256: the base64url SHA-256 of the verifier Claude keeps.
  code_challenge text not null check (code_challenge ~ '^[A-Za-z0-9_-]{43}$'),
  -- Claude's own, given back to it with the answer.
  state text,
  resource text not null,
  expires_at timestamptz not null,
  -- The Member the Allow page last named, and the SHA-256 of what that page must send back.
  opened_by uuid references member (id),
  confirmation_hash bytea check (length(confirmation_hash) = 32),
  answer text check (answer in ('allowed', 'refused')),
  code_hash bytea unique check (length(code_hash) = 32),
  code_expires_at timestamptz,
  -- Set when the code is used.
  connection_id uuid references claude_connection (id),
  check ((opened_by is null) = (confirmation_hash is null)),
  check (answer is null or opened_by is not null),
  check ((answer is not distinct from 'allowed') = (code_hash is not null)),
  check ((code_hash is null) = (code_expires_at is null)),
  check (connection_id is null or code_hash is not null)
);
create index claude_authorization_client_id_idx on claude_authorization (client_id);
create index claude_authorization_expires_at_idx on claude_authorization (expires_at);

create table claude_token (
  token_hash bytea primary key check (length(token_hash) = 32),
  connection_id uuid not null references claude_connection (id),
  kind text not null check (kind in ('access', 'refresh')),
  -- An access token's end; a refresh token lasts until it is replaced or its connection ends.
  expires_at timestamptz,
  replaced_at timestamptz,
  check ((kind = 'access') = (expires_at is not null)),
  check (kind = 'refresh' or replaced_at is null)
);
create index claude_token_connection_id_idx on claude_token (connection_id);

-- One row per registration and per request, for the window only: the SHA-256 of the visitor's address,
-- never the address (as password_reset_attempt, RP-1058).
create table claude_visitor_attempt (
  kind text not null check (kind in ('register', 'authorize')),
  visitor_sha256 bytea not null check (length(visitor_sha256) = 32),
  attempted_at timestamptz not null
);
create index claude_visitor_attempt_visitor_idx on claude_visitor_attempt (kind, visitor_sha256, attempted_at);
create index claude_visitor_attempt_at_idx on claude_visitor_attempt (attempted_at);

alter table claude_client enable row level security;
alter table claude_connection enable row level security;
alter table claude_authorization enable row level security;
alter table claude_token enable row level security;
alter table claude_visitor_attempt enable row level security;
revoke all on claude_client, claude_connection, claude_authorization, claude_token, claude_visitor_attempt from rabaed_app;
revoke all on claude_client, claude_connection, claude_authorization, claude_token, claude_visitor_attempt from rabaed_admin;

-- Counts a visitor's call and says whether it is within the limit; one over it is not counted.
create function app.take_claude_attempt(p_kind text, p_visitor_sha256 bytea, p_at timestamptz, p_per_visitor integer, p_window interval)
  returns boolean
  language plpgsql volatile security definer
  set search_path = pg_catalog, public
  as $$
    begin
      perform pg_advisory_xact_lock(hashtextextended('claude_visitor_attempt:' || p_kind || ':' || encode(p_visitor_sha256, 'hex'), 0));
      delete from claude_visitor_attempt a where a.attempted_at <= p_at - p_window;
      if (select count(*) from claude_visitor_attempt a
          where a.kind = p_kind and a.visitor_sha256 = p_visitor_sha256 and a.attempted_at > p_at - p_window) >= p_per_visitor then
        return false;
      end if;
      insert into claude_visitor_attempt (kind, visitor_sha256, attempted_at) values (p_kind, p_visitor_sha256, p_at);
      return true;
    end
  $$;

-- Registers a client: its id, or null past the visitor's limit. First deletes requests that ended
-- over p_unused_for ago, then registrations as old with no request left and no connection.
create function app.register_claude_client(
  p_visitor_sha256 bytea, p_now timestamptz, p_per_visitor integer, p_window interval, p_unused_for interval
) returns uuid
  language plpgsql volatile security definer
  set search_path = pg_catalog, public
  as $$
    declare
      v_at timestamptz := greatest(p_now, now());
      v_client_id uuid;
      v_unused uuid[];
    begin
      if not app.take_claude_attempt('register', p_visitor_sha256, v_at, p_per_visitor, p_window) then
        return null;
      end if;
      delete from claude_authorization a where a.id in (
        select old.id from claude_authorization old where old.expires_at <= v_at - p_unused_for for update skip locked
      );
      -- Locked, then looked at again: a request committed just before the lock keeps its client.
      v_unused := array(
        select old.id from claude_client old
        where old.registered_at <= v_at - p_unused_for
          and not exists (select 1 from claude_authorization a where a.client_id = old.id)
          and not exists (select 1 from claude_connection cc where cc.client_id = old.id)
        for update skip locked
      );
      delete from claude_client c
      where c.id = any (v_unused)
        and not exists (select 1 from claude_authorization a where a.client_id = c.id);
      insert into claude_client (registered_at) values (v_at) returning id into v_client_id;
      return v_client_id;
    end
  $$;

create function app.is_claude_client(p_client_id uuid) returns boolean
  language plpgsql stable security definer
  set search_path = pg_catalog, public
  as $$
    #variable_conflict use_column
    begin
      return exists (select 1 from claude_client c where c.id = p_client_id);
    end
  $$;

-- Keeps a registered client's request until a Member answers it: 'requested', or 'unknown_client',
-- or 'too_many_attempts' past the visitor's limit.
create function app.request_claude_connection(
  p_client_id uuid, p_request_hash bytea, p_code_challenge text, p_state text, p_resource text,
  p_visitor_sha256 bytea, p_now timestamptz, p_ttl interval, p_per_visitor integer, p_window interval
) returns text
  language plpgsql volatile security definer
  set search_path = pg_catalog, public
  as $$
    declare
      v_at timestamptz := greatest(p_now, now());
    begin
      -- Kept from deletion until the request is in.
      perform 1 from claude_client c where c.id = p_client_id for key share;
      if not found then
        return 'unknown_client';
      end if;
      if not app.take_claude_attempt('authorize', p_visitor_sha256, v_at, p_per_visitor, p_window) then
        return 'too_many_attempts';
      end if;
      insert into claude_authorization (client_id, request_hash, code_challenge, state, resource, expires_at)
      values (p_client_id, p_request_hash, p_code_challenge, p_state, p_resource, v_at + p_ttl);
      return 'requested';
    end
  $$;

-- The acting Member opens the Allow page: the request is now theirs to answer, with this page's
-- confirmation only. False when it is unknown, expired or answered.
create function app.open_claude_request(p_request_hash bytea, p_confirmation_hash bytea, p_now timestamptz)
  returns boolean
  language plpgsql volatile security definer
  set search_path = pg_catalog, public
  as $$
    declare
      v_member_id uuid := app.current_member_id();
    begin
      if not app.principal_is_active(v_member_id, null) then
        return false;
      end if;
      update claude_authorization a set opened_by = v_member_id, confirmation_hash = p_confirmation_hash
      where a.request_hash = p_request_hash and a.answer is null and a.expires_at > greatest(p_now, now());
      return found;
    end
  $$;

-- The acting Member's answer, once: allowed with the SHA-256 of the code it gives, or refused with
-- none. One row with Claude's state; no row when the request is unknown, expired, answered, or was
-- last opened by another Member or page.
create function app.answer_claude_request(
  p_request_hash bytea, p_confirmation_hash bytea, p_code_hash bytea, p_now timestamptz, p_code_ttl interval
) returns table (state text)
  language plpgsql volatile security definer
  set search_path = pg_catalog, public
  as $$
    #variable_conflict use_column
    declare
      v_at timestamptz := greatest(p_now, now());
      v_member_id uuid := app.current_member_id();
    begin
      if not app.principal_is_active(v_member_id, null) then
        return;
      end if;
      return query
        update claude_authorization a
        set answer = case when p_code_hash is null then 'refused' else 'allowed' end,
            code_hash = p_code_hash,
            code_expires_at = case when p_code_hash is not null then v_at + p_code_ttl end
        where a.request_hash = p_request_hash and a.answer is null and a.expires_at > v_at
          and a.opened_by = v_member_id and a.confirmation_hash = p_confirmation_hash
        returning a.state;
    end
  $$;

-- Gives a connection an access token and a refresh token.
create function app.issue_claude_tokens(p_connection_id uuid, p_access_hash bytea, p_refresh_hash bytea, p_access_expires_at timestamptz)
  returns void
  language plpgsql volatile security definer
  set search_path = pg_catalog, public
  as $$
    begin
      insert into claude_token (token_hash, connection_id, kind, expires_at)
      values (p_access_hash, p_connection_id, 'access', p_access_expires_at), (p_refresh_hash, p_connection_id, 'refresh', null);
    end
  $$;

create function app.end_claude_connection(p_connection_id uuid, p_reason text, p_at timestamptz)
  returns void
  language plpgsql volatile security definer
  set search_path = pg_catalog, public
  as $$
    begin
      update claude_connection c set ended_at = p_at, end_reason = p_reason where c.id = p_connection_id and c.ended_at is null;
    end
  $$;

-- Exchanges a code, once, for a new connection and its tokens. 'issued', or 'invalid_client' for a
-- client Rabaed doesn't know, or 'invalid_grant' for anything else, which never says why: an
-- unknown, used, expired or another client's code, another verifier or address, a Member no longer
-- active. A used code ends the connection it gave (RFC 6749, 4.1.2).
create function app.exchange_claude_code(
  p_client_id uuid, p_code_hash bytea, p_code_challenge text, p_resource text,
  p_access_hash bytea, p_refresh_hash bytea, p_now timestamptz, p_access_ttl interval
) returns text
  language plpgsql volatile security definer
  set search_path = pg_catalog, public
  as $$
    declare
      v_at timestamptz := greatest(p_now, now());
      v_request claude_authorization;
      v_connection_id uuid;
    begin
      if not app.is_claude_client(p_client_id) then
        return 'invalid_client';
      end if;
      select * into v_request from claude_authorization a
      where a.code_hash = p_code_hash and a.client_id = p_client_id
      for update;
      if v_request.id is null then
        return 'invalid_grant';
      end if;
      if v_request.connection_id is not null then
        perform app.end_claude_connection(v_request.connection_id, 'code_reused', v_at);
        return 'invalid_grant';
      end if;
      if v_request.code_expires_at <= v_at or v_request.code_challenge <> p_code_challenge or v_request.resource <> p_resource
        or not app.principal_is_active(v_request.opened_by, null) then
        return 'invalid_grant';
      end if;
      insert into claude_connection (member_id, client_id, resource, connected_at)
      values (v_request.opened_by, p_client_id, p_resource, v_at)
      returning id into v_connection_id;
      update claude_authorization a set connection_id = v_connection_id where a.id = v_request.id;
      perform app.issue_claude_tokens(v_connection_id, p_access_hash, p_refresh_hash, v_at + p_access_ttl);
      return 'issued';
    end
  $$;

-- Replaces a refresh token with a new pair; answers as app.exchange_claude_code. A token replaced
-- within p_retry_window gives a further pair and leaves the earlier one working, since Rabaed can't
-- tell which of the two answers Claude kept; using either pair then replaces both. After the window
-- a replaced token is a copy someone kept, and ends the connection.
create function app.refresh_claude_token(
  p_client_id uuid, p_token_hash bytea, p_resource text,
  p_access_hash bytea, p_refresh_hash bytea, p_now timestamptz, p_access_ttl interval, p_retry_window interval
) returns text
  language plpgsql volatile security definer
  set search_path = pg_catalog, public
  as $$
    declare
      v_at timestamptz := greatest(p_now, now());
      v_connection claude_connection;
      v_replaced_at timestamptz;
    begin
      if not app.is_claude_client(p_client_id) then
        return 'invalid_client';
      end if;
      -- One refresh of a connection at a time; the token is read again under the lock.
      select c.* into v_connection from claude_connection c
      where c.client_id = p_client_id
        and c.id = (select t.connection_id from claude_token t where t.token_hash = p_token_hash and t.kind = 'refresh')
      for update;
      if v_connection.id is null or v_connection.ended_at is not null then
        return 'invalid_grant';
      end if;
      select t.replaced_at into v_replaced_at from claude_token t where t.token_hash = p_token_hash;
      if v_replaced_at <= v_at - p_retry_window then
        perform app.end_claude_connection(v_connection.id, 'refresh_token_reused', v_at);
        return 'invalid_grant';
      end if;
      if v_connection.resource <> p_resource or not app.principal_is_active(v_connection.member_id, null) then
        return 'invalid_grant';
      end if;
      if v_replaced_at is null then
        update claude_token t set replaced_at = v_at
        where t.connection_id = v_connection.id and t.kind = 'refresh' and t.replaced_at is null;
      end if;
      delete from claude_token t where t.connection_id = v_connection.id and t.expires_at <= v_at;
      perform app.issue_claude_tokens(v_connection.id, p_access_hash, p_refresh_hash, v_at + p_access_ttl);
      return 'issued';
    end
  $$;

-- Who an access token reads as at an MCP address, checked at every call: no row when it is unknown,
-- expired or for another address, its connection ended, or its Member or their Company isn't active.
create function app.claude_token_principal(p_token_hash bytea, p_resource text, p_now timestamptz)
  returns table (connection_id uuid, member_id uuid)
  language plpgsql stable security definer
  set search_path = pg_catalog, public
  as $$
    #variable_conflict use_column
    begin
      return query
        select c.id, c.member_id
        from claude_token t join claude_connection c on c.id = t.connection_id
        where t.token_hash = p_token_hash and t.kind = 'access' and t.expires_at > greatest(p_now, now())
          and c.ended_at is null and c.resource = p_resource
          and app.principal_is_active(c.member_id, null);
    end
  $$;

-- The first three are steps of the others: nobody else runs them.
revoke all on function
  app.take_claude_attempt(text, bytea, timestamptz, integer, interval),
  app.issue_claude_tokens(uuid, bytea, bytea, timestamptz),
  app.end_claude_connection(uuid, text, timestamptz),
  app.register_claude_client(bytea, timestamptz, integer, interval, interval),
  app.is_claude_client(uuid),
  app.request_claude_connection(uuid, bytea, text, text, text, bytea, timestamptz, interval, integer, interval),
  app.open_claude_request(bytea, bytea, timestamptz),
  app.answer_claude_request(bytea, bytea, bytea, timestamptz, interval),
  app.exchange_claude_code(uuid, bytea, text, text, bytea, bytea, timestamptz, interval),
  app.refresh_claude_token(uuid, bytea, text, bytea, bytea, timestamptz, interval, interval),
  app.claude_token_principal(bytea, text, timestamptz)
  from public;
grant execute on function
  app.register_claude_client(bytea, timestamptz, integer, interval, interval),
  app.is_claude_client(uuid),
  app.request_claude_connection(uuid, bytea, text, text, text, bytea, timestamptz, interval, integer, interval),
  app.open_claude_request(bytea, bytea, timestamptz),
  app.answer_claude_request(bytea, bytea, bytea, timestamptz, interval),
  app.exchange_claude_code(uuid, bytea, text, text, bytea, bytea, timestamptz, interval),
  app.refresh_claude_token(uuid, bytea, text, bytea, bytea, timestamptz, interval, interval),
  app.claude_token_principal(bytea, text, timestamptz)
  to rabaed_app;
