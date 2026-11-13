-- Security advisor 0011: pin the trigger function's search_path.
alter function public.set_updated_at() set search_path = '';
