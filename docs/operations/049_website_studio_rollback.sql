-- Migration 049 rollback. Manual-only; never run from the application startup.
-- Precondition: all eight tables are empty, or their data has been separately
-- backed up and the operator explicitly accepts its removal.
begin;
do $rollback$
declare
  table_name text;
  has_rows boolean;
begin
  foreach table_name in array array[
    'website_studio_audit',
    'website_studio_media',
    'website_studio_navigation',
    'website_studio_designs',
    'website_studio_templates',
    'website_studio_components',
    'website_studio_page_versions',
    'website_studio_pages'
  ] loop
    execute format('select exists (select 1 from public.%I)', table_name) into has_rows;
    if has_rows then
      raise exception 'Rollback 049 stopped because public.% is not empty', table_name;
    end if;
  end loop;

  drop table public.website_studio_audit;
  drop table public.website_studio_media;
  drop table public.website_studio_navigation;
  drop table public.website_studio_designs;
  drop table public.website_studio_templates;
  drop table public.website_studio_components;
  drop table public.website_studio_page_versions;
  drop table public.website_studio_pages;
end
$rollback$;
commit;
