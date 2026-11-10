-- unaccent() can't be used in indexes because it isn't IMMUTABLE (its dictionary could change).
-- This wrapper pins the dictionary, so unique indexes can ignore accents
-- (e.g. categories: "Cabelo" and "Cábelo" count as the same name).
CREATE OR REPLACE FUNCTION immutable_unaccent(text)
  RETURNS text
  LANGUAGE sql
  IMMUTABLE PARALLEL SAFE STRICT
AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;
