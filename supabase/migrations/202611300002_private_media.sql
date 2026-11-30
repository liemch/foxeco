-- Local PostgreSQL and PGlite have no Supabase Storage schemas.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    execute $storage$
      insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('foxeco-posts', 'foxeco-posts', false, 3145728, array['image/jpeg','image/png','image/webp'])
      on conflict (id) do update set public = false,
        file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types
    $storage$;
  end if;
end;
$$;
