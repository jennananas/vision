alter table public.user_documents
  drop constraint if exists user_documents_document_key_check;

alter table public.user_documents
  add constraint user_documents_document_key_check
  check (document_key in ('goals', 'victories', 'pixel_grids', 'pixel_palettes', 'wall_quote', 'arcs', 'hidden_pages', 'wishlist', 'routines', 'dashboard', 'diet_journal', 'navigation_order'));
