INSERT INTO public.product_categories (name, slug, icon, sort_order)
VALUES
  ('Medicine', 'medicine', 'medication', 8),
  ('Stationery', 'stationery', 'edit_note', 9)
ON CONFLICT (slug) DO NOTHING;
