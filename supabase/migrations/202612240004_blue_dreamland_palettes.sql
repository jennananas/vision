alter table public.profiles
  drop constraint if exists profiles_palette_check;

alter table public.profiles
  add constraint profiles_palette_check
  check (palette in ('default', 'tropical', 'peach', 'night', 'latte', 'green', 'blue', 'dreamland'));
