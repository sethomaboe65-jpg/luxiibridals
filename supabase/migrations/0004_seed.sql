-- The nine example pieces from the original page. All are drafts with no price,
-- so nothing here is visible to shoppers until the owner publishes it.
insert into public.categories (name, slug, sort_order) values
  ('Bridal fans', 'bridal-fans', 1), ('Fascinators', 'fascinators', 2), ('Hatinators', 'hatinators', 3),
  ('Tiaras and crowns', 'tiaras-and-crowns', 4), ('Headbands', 'headbands', 5),
  ('Bridesmaids', 'bridesmaids', 6), ('Floral craft', 'floral-craft', 7)
on conflict (slug) do nothing;

insert into public.products (category_id, name, slug, description)
select c.id, v.name, v.slug, v.description from (values
  ('fascinators', 'Pink Floral Fascinator', 'pink-floral-fascinator', 'A sculpted fascinator with soft petals and a netted trim.'),
  ('fascinators', 'Feather Fascinator', 'feather-fascinator', 'Curled feathers on a comfortable base for a statement look.'),
  ('hatinators', 'Hatinator', 'hatinator', 'A larger, hat-style headpiece that sits flat on the crown.'),
  ('bridal-fans', 'Lacey Bridal Hand Fan', 'lacey-bridal-hand-fan', 'A delicate lace fan for the bride to carry through the day.'),
  ('bridal-fans', 'Ombre Crystal Fan', 'ombre-crystal-fan', 'A fan finished with crystals that fade from one colour to the next.'),
  ('tiaras-and-crowns', 'Tiara and Crown', 'tiara-and-crown', 'A sparkling crown for the bride, in gold or silver tones.'),
  ('headbands', 'Beaded Headband', 'beaded-headband', 'A headband with beads and crystals that is easy to wear.'),
  ('bridesmaids', 'Bridesmaid Set', 'bridesmaid-set', 'Matching headpieces in the wedding colours, made for the whole group.'),
  ('floral-craft', 'Floral Craft', 'floral-craft', 'Handmade flowers and arrangements to match the wedding theme.')
) as v(cat, name, slug, description) join public.categories c on c.slug = v.cat
on conflict (slug) do nothing;
