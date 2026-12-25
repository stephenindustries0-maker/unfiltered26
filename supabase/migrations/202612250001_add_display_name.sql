ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS display_name text;

UPDATE public.users
SET display_name = username
WHERE display_name IS NULL;
