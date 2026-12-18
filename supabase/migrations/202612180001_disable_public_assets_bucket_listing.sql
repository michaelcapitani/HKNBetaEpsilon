-- Public buckets already serve files by direct public URL without a broad
-- SELECT policy on storage.objects (which enabled anonymous bucket listing).
drop policy if exists "Public can view public-assets" on storage.objects;
