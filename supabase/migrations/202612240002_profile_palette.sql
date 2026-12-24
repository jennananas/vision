alter table public.profiles
  add column palette text not null default 'default'
  check (palette in ('default', 'tropical', 'peach', 'night', 'latte', 'green'));
