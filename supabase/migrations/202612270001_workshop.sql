-- Staging baseline. Mutations from non-owners require validated server transactions.
create table public.workshop_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 staff_id text unique not null,
 role text not null check(role in ('Owner','Manager','Designer','Cashier','Worker')),
 worker_id text unique,
 check(role <> 'Worker' or worker_id is not null)
);
create table public.workshop_records (
 kind text not null,
 id text not null,
 body jsonb not null check (jsonb_typeof(body)='object' and body ? 'id' and body->>'id'=id and not (body ?| array['password','pin'])),
 primary key(kind,id)
);
alter table public.workshop_members enable row level security;
alter table public.workshop_records enable row level security;
revoke all on public.workshop_members, public.workshop_records from public, anon, authenticated;
grant select on public.workshop_members to authenticated;
grant select,insert,update,delete on public.workshop_records to authenticated;
create policy own_membership on public.workshop_members for select to authenticated using (user_id=auth.uid());
create policy owner_records on public.workshop_records for all to authenticated
 using(exists(select 1 from public.workshop_members where user_id=auth.uid() and role='Owner'))
 with check(exists(select 1 from public.workshop_members where user_id=auth.uid() and role='Owner'));

-- Whitelist fields before returning worker data. No direct access to raw records.
create function public.read_workshop() returns table(kind text,id text,body jsonb)
language sql stable security definer set search_path='' as $$
 select r.kind,r.id,
 case when m.role='Worker' then
 (select jsonb_object_agg(e.key,e.value) from jsonb_each(r.body) e
 where e.key=any(array['id','name','stage','due','specification','stock','unit','category','reorderLevel','clockIn','clockOut','date','order','material','quantity','problem','photo']))
 when m.role='Owner' then r.body
 when r.kind='Projects' then r.body-'cost'-'revenue'
 else r.body-'pieceRate'-'dailyWage' end
 from public.workshop_records r join public.workshop_members m on m.user_id=auth.uid()
 where m.role='Owner'
 or (m.role='Manager' and r.kind in ('Products','Decor','Materials','Suppliers','Orders','Workers','Attendance','Customers','Quotes','Invoices','Payments','Expenses','Projects','Consultations','Mood boards','Proposals','BOQ','Installations','Usage','Problems'))
 or (m.role='Designer' and r.kind in ('Projects','Consultations','Mood boards','Proposals','BOQ','Installations','Products','Decor','Customers','Suppliers'))
 or (m.role='Cashier' and r.kind in ('Invoices','Quotes','Payments','Products','Customers'))
 or (m.role='Worker' and (r.kind='Materials'
 or (r.kind in ('Orders','Attendance') and r.body->>'worker'=m.worker_id)
 or (r.kind in ('Usage','Problems') and exists(select 1 from public.workshop_records j where j.kind='Orders' and j.id=r.body->>'order' and j.body->>'worker'=m.worker_id))));
$$;
revoke all on function public.read_workshop() from public,anon;
grant execute on function public.read_workshop() to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
select n,n,false,3000000,array['image/jpeg','image/png','image/webp','application/pdf']
from unnest(array['receipts','mood-boards','job-problems']) as n on conflict do nothing;
create policy workshop_files on storage.objects for select to authenticated using (
 bucket_id in ('receipts','mood-boards','job-problems') and exists (
 select 1 from public.workshop_members m where m.user_id=auth.uid() and
 (m.role in ('Owner','Manager') or (m.role='Designer' and bucket_id='mood-boards')
 or (m.role='Worker' and bucket_id='job-problems' and (storage.foldername(name))[1]=auth.uid()::text))));
-- Writes go through a server endpoint that verifies role, assignment and file type.

