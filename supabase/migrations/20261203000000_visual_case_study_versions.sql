
BEGIN;

-- Visual CMS V2. Review and apply separately; this migration does not copy,
-- publish, delete, or change any existing project, block, or media relationship.

create table public.case_study_versions (
  id uuid primary key default gen_random_uuid(),
  project_id text not null references public.projects(id) on delete restrict,
  revision integer not null default 0 check (revision >= 0),
  status public.content_status not null default 'draft',
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (project_id, revision),
  unique (project_id, id),
  check ((status = 'draft' and revision = 0 and published_at is null)
    or (status = 'published' and revision > 0 and published_at is not null))
);

create table public.case_study_publications (
  project_id text primary key references public.projects(id) on delete restrict,
  version_id uuid not null,
  foreign key (project_id, version_id) references public.case_study_versions(project_id, id) on delete restrict,
  updated_at timestamptz not null default now()
);

create index case_study_versions_project_history_idx
  on public.case_study_versions (project_id, revision desc);

create trigger case_study_versions_updated_at before update on public.case_study_versions
  for each row execute function public.set_updated_at();

alter table public.case_study_versions enable row level security;
alter table public.case_study_publications enable row level security;

revoke all on public.case_study_versions, public.case_study_publications from anon, authenticated;
grant select on public.case_study_versions, public.case_study_publications to anon, authenticated;
grant insert, update on public.case_study_versions to authenticated;

create policy "owner reads case study versions" on public.case_study_versions
  for select to authenticated using (public.is_portfolio_owner());
create policy "public reads current case study version" on public.case_study_versions
  for select to anon, authenticated using (
    status = 'published' and exists (
      select 1 from public.case_study_publications head
      join public.projects project on project.id = head.project_id
      where head.version_id = case_study_versions.id
  and head.project_id = case_study_versions.project_id
        and project.status = 'published'
    )
  );
create policy "owner creates draft case study version" on public.case_study_versions
  for insert to authenticated with check (
    public.is_portfolio_owner() and status = 'draft' and revision = 0
      and created_by = auth.uid()
  );
create policy "owner edits draft case study version" on public.case_study_versions
  for update to authenticated using (public.is_portfolio_owner() and status = 'draft')
  with check (public.is_portfolio_owner() and status = 'draft' and revision = 0
    and created_by = auth.uid());
create policy "public reads current case study pointer" on public.case_study_publications
  for select to anon, authenticated using (
    exists (select 1 from public.projects project
      where project.id = project_id and project.status = 'published')
  );
create policy "owner reads all case study pointers" on public.case_study_publications
  for select to authenticated using (public.is_portfolio_owner());

-- Explicit paths prevent an owner-supplied list from omitting a referenced image.
create function public.case_study_snapshot_media_ids(document jsonb)
returns setof text language sql stable set search_path = public as $$
  select distinct media_id from (
    select document #>> '{media,cover,id}' as media_id
    union all select item ->> 'id' from jsonb_array_elements(
      case when jsonb_typeof(document #> '{media,gallery}') = 'array'
        then document #> '{media,gallery}' else '[]'::jsonb end) item
    union all select document #>> '{caseStudy,comparison,before,id}'
    union all select document #>> '{caseStudy,comparison,after,id}'
    union all select document #>> '{caseStudy,architectureDiagram,id}'
    union all select document #>> '{caseStudy,systemMedia,tokens,id}'
    union all select document #>> '{caseStudy,systemMedia,components,id}'
    union all select document #>> '{caseStudy,systemMedia,interactions,id}'
    union all select document #>> '{caseStudy,engineeringMedia,id}'
  ) refs where media_id is not null and media_id <> '';
$$;
revoke all on function public.case_study_snapshot_media_ids(jsonb) from public, anon, authenticated;
grant execute on function public.case_study_snapshot_media_ids(jsonb) to service_role;

-- Publishes an immutable copy. The source draft remains editable; historical
-- published versions remain intact. Passing a past published version restores it
-- by creating a new revision, never by rewinding the pointer to a mutable row.
create function public.publish_case_study_version(source_version_id uuid, expected_updated_at timestamptz default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare source_row public.case_study_versions%rowtype;
declare next_revision integer;
declare new_id uuid;
declare project_status public.content_status;
begin
  if not public.is_portfolio_owner() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select * into source_row from public.case_study_versions
    where id = source_version_id for update;
  if not found then raise exception 'Case-study version not found'; end if;
  if source_row.status = 'draft' and
     (expected_updated_at is null or source_row.updated_at <> expected_updated_at) then
    raise exception 'Draft changed since it was loaded; reload before publishing';
  end if;

  -- Serialize revisions for this project without locking unrelated projects.
  select status into project_status from public.projects where id = source_row.project_id for update;
  if not found then raise exception 'Project not found'; end if;
  if project_status <> 'published' then
    raise exception 'Publish the project record before publishing its case study';
  end if;
  if source_row.snapshot ->> 'schemaVersion' <> '1'
     or source_row.snapshot ->> 'projectId' <> source_row.project_id
     or jsonb_typeof(source_row.snapshot -> 'project') <> 'object'
     or jsonb_typeof(source_row.snapshot -> 'caseStudy') <> 'object'
     or nullif(trim(source_row.snapshot #>> '{project,name}'), '') is null
     or nullif(trim(source_row.snapshot #>> '{project,tagline}'), '') is null
     or nullif(trim(source_row.snapshot #>> '{caseStudy,summary}'), '') is null
  then raise exception 'Case-study version is incomplete or invalid'; end if;

  if exists (
    select 1 from public.case_study_snapshot_media_ids(source_row.snapshot) ref
    left join public.media_assets media on media.id = ref
    where media.id is null or not media.is_public
       or media.bucket <> 'portfolio-published'
       or nullif(trim(media.alt_text), '') is null
  ) then raise exception 'Every referenced image must be promoted and have alt text'; end if;

  select coalesce(max(revision), 0) + 1 into next_revision
    from public.case_study_versions where project_id = source_row.project_id;
  insert into public.case_study_versions
    (project_id, revision, status, snapshot, created_by, published_at)
    values (source_row.project_id, next_revision, 'published', source_row.snapshot,
      auth.uid(), now()) returning id into new_id;
  insert into public.case_study_publications (project_id, version_id)
    values (source_row.project_id, new_id)
    on conflict (project_id) do update
      set version_id = excluded.version_id, updated_at = now();
  return new_id;
end;
$$;
revoke all on function public.publish_case_study_version(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.publish_case_study_version(uuid, timestamptz) to authenticated;

-- The first visual publication replaces legacy rendering without deleting
-- its source rows. This owner-only operation restores that original page.
create function public.restore_legacy_case_study(requested_project_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_portfolio_owner() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  perform 1 from public.projects where id = requested_project_id for update;
  if not found then raise exception 'Project not found'; end if;
  delete from public.case_study_publications where project_id = requested_project_id;
end;
$$;
revoke all on function public.restore_legacy_case_study(text) from public, anon, authenticated;
grant execute on function public.restore_legacy_case_study(text) to authenticated;

-- A published snapshot is another legitimate reference for short-lived signed
-- media URLs. Draft versions and historical versions are never eligible here.
create or replace function public.resolve_published_media_asset(requested_media_id text)
returns table (bucket text, storage_path text)
language sql stable security definer set search_path = public as $$
  select media.bucket, media.storage_path from public.media_assets media
  where media.id = requested_media_id and media.is_public
    and (
      exists (select 1 from public.project_media relation
        join public.projects project on project.id = relation.project_id
        where relation.media_id = media.id and project.status = 'published')
      or exists (select 1 from public.case_study_blocks block
        join public.projects project on project.id = block.project_id
        where project.status = 'published' and block.status = 'published'
          and (block.payload ->> 'mediaId' = media.id
            or block.payload ->> 'beforeMediaId' = media.id
            or block.payload ->> 'afterMediaId' = media.id
            or coalesce(block.payload -> 'mediaIds', '[]'::jsonb) ? media.id))
      or exists (select 1 from public.case_study_publications head
        join public.case_study_versions version on version.id = head.version_id
        join public.projects project on project.id = head.project_id
        where project.status = 'published' and version.status = 'published'
          and media.id in (select public.case_study_snapshot_media_ids(version.snapshot)))
      or exists (select 1 from public.site_settings site
        where site.id = 'primary' and site.status = 'published'
          and (site.resume ->> 'mediaId' = media.id
            or site.profile ->> 'avatarMediaId' = media.id))
    ) limit 1;
$$;
revoke all on function public.resolve_published_media_asset(text) from public, anon, authenticated;
grant execute on function public.resolve_published_media_asset(text) to service_role;

-- Keep delete-media's usage guard aware of all historical versions and drafts.
create or replace function public.find_media_asset_usage(requested_media_id text)
returns table (resource_type text, resource_id text, detail text)
language sql stable security definer set search_path = public as $$
  select 'project_media', relation.project_id, relation.role
  from public.project_media relation where relation.media_id = requested_media_id
  union all
  select 'case_study_block', block.id, block.block_type
  from public.case_study_blocks block
  where block.payload ->> 'mediaId' = requested_media_id
     or block.payload ->> 'beforeMediaId' = requested_media_id
     or block.payload ->> 'afterMediaId' = requested_media_id
     or coalesce(block.payload -> 'mediaIds', '[]'::jsonb) ? requested_media_id
  union all
  select 'case_study_version', version.id::text, version.status::text
  from public.case_study_versions version
  where requested_media_id in
    (select public.case_study_snapshot_media_ids(version.snapshot))
  union all
  select 'resume', site.id, 'resume media' from public.site_settings site
  where site.resume ->> 'mediaId' = requested_media_id
  union all
  select 'profile', site.id, 'profile photo' from public.site_settings site
  where site.profile ->> 'avatarMediaId' = requested_media_id;
$$;
revoke all on function public.find_media_asset_usage(text) from public, anon, authenticated;
grant execute on function public.find_media_asset_usage(text) to service_role;

COMMIT;
