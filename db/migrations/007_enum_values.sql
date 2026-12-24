-- Additive enum values for marketplace roles and funding labels.
-- New values must be committed before later migrations use them.

do $$ begin
  alter type public.user_role add value if not exists 'opportunity_manager';
exception when duplicate_object then null;
end $$;

do $$ begin
  alter type public.funding_type add value if not exists 'tuition_only';
exception when duplicate_object then null;
end $$;

do $$ begin
  alter type public.funding_type add value if not exists 'unpaid';
exception when duplicate_object then null;
end $$;
