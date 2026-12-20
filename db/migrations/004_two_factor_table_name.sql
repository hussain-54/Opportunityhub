-- Better Auth twoFactor plugin expects model/table name "twoFactor" (camelCase).
alter table if exists public.two_factor rename to "twoFactor";
