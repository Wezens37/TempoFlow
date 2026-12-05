-- Run once in a NEW Supabase project (or review before using an existing project).
-- No browser credentials. Only server service_role can access tables and RPCs.
create table if not exists public.tf_reports (
 id uuid primary key default gen_random_uuid(), owner_hash text not null, rate_hash text not null,
 category text not null check(category in ('pothole','obstruction','flooding','signal','sidewalk','lighting','waste','other')),
 severity text not null check(severity in ('low','moderate','high')),
 lat double precision not null check(lat between 36.8 and 38.5), lon double precision not null check(lon between -123.2 and -121.2),
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '48 hours'
);
create index if not exists tf_reports_expiry on public.tf_reports(expires_at);
create table if not exists public.tf_report_limits (
 id uuid primary key default gen_random_uuid(), owner_hash text not null, rate_hash text not null,
 created_at timestamptz not null default now()
);
alter table public.tf_report_limits enable row level security;
revoke all on public.tf_report_limits from anon,authenticated,public;
grant select,insert,delete on public.tf_report_limits to service_role;
create table if not exists public.tf_reminders (
 device_hash text primary key, routine jsonb not null, subscription jsonb not null,
 next_run_at timestamptz not null, enabled boolean not null default true,
 latest jsonb, lease_id uuid, updated_at timestamptz not null default now()
);
create index if not exists tf_reminders_due on public.tf_reminders(next_run_at) where enabled;
alter table public.tf_reports enable row level security;
alter table public.tf_reminders enable row level security;
revoke all on public.tf_reports,public.tf_reminders from anon,authenticated,public;
grant select,insert,update,delete on public.tf_reports,public.tf_reminders to service_role;
create or replace function public.tf_create_report(p_owner text,p_rate text,p_category text,p_severity text,p_lat double precision,p_lon double precision) returns uuid language plpgsql set search_path=public as $$
declare new_id uuid;
begin
 perform pg_advisory_xact_lock(837503);
 delete from tf_reports where expires_at<now()-interval '1 day';
 delete from tf_report_limits where created_at<now()-interval '1 day';
 if (select count(*) from tf_reports where expires_at>now())>=500 or (select count(*) from tf_report_limits where created_at>now()-interval '1 day' and (owner_hash=p_owner or rate_hash=p_rate))>=3 then return null; end if;
 insert into tf_reports(owner_hash,rate_hash,category,severity,lat,lon) values(p_owner,p_rate,p_category,p_severity,p_lat,p_lon) returning id into new_id;
 insert into tf_report_limits(owner_hash,rate_hash) values(p_owner,p_rate);
 return new_id;
end $$;
create or replace function public.tf_upsert_reminder(p jsonb) returns boolean language plpgsql set search_path=public as $$
begin
 perform pg_advisory_xact_lock(837504);
 -- Small quota-controlled pilot: max 10 device schedules. A subscription cannot be assigned to a different device.
 if exists(select 1 from tf_reminders where subscription->>'endpoint'=p->'subscription'->>'endpoint' and device_hash<>p->>'device_hash') then return false; end if;
 if not exists(select 1 from tf_reminders where device_hash=p->>'device_hash') and (select count(*) from tf_reminders)>=10 then return false; end if;
 insert into tf_reminders(device_hash,routine,subscription,next_run_at,enabled,latest,lease_id,updated_at)
 values(p->>'device_hash',p->'routine',p->'subscription',(p->>'next_run_at')::timestamptz,true,null,null,now())
 on conflict(device_hash) do update set routine=excluded.routine,subscription=excluded.subscription,next_run_at=excluded.next_run_at,enabled=true,latest=null,lease_id=null,updated_at=now();
 return true;
end $$;
create or replace function public.tf_claim_reminders(batch_size integer default 1) returns setof public.tf_reminders language sql set search_path=public as $$
 update tf_reminders r set next_run_at=now()+interval '15 minutes',lease_id=gen_random_uuid() where device_hash in (
 select device_hash from tf_reminders where enabled and next_run_at<=now() order by next_run_at limit least(greatest(batch_size,1),2) for update skip locked
 ) returning r.*;
$$;
revoke execute on function public.tf_create_report(text,text,text,text,double precision,double precision),public.tf_upsert_reminder(jsonb),public.tf_claim_reminders(integer) from public,anon,authenticated;
grant execute on function public.tf_create_report(text,text,text,text,double precision,double precision),public.tf_upsert_reminder(jsonb),public.tf_claim_reminders(integer) to service_role;
