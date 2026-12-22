-- The banners announced discounts that no product has. The figures now match
-- the largest discount in each category (laptops 10%, accessories 19%), and the
-- gaming banner opens the accessories it talks about.
-- Only the texts seen in production are replaced: later edits are kept.
update public.banners
set eyebrow = 'Hasta 10% dscto.',
    subtitle = 'Hasta 10% de descuento en laptops seleccionadas'
where title = 'Cyber Ranti'
  and subtitle = 'Hasta 25% de descuento en laptops seleccionadas';

update public.banners
set eyebrow = 'Hasta 19% dscto.',
    subtitle = 'Hasta 19% de descuento en accesorios gamer',
    link = '/productos?categoria=accesorios'
where title = 'Lo mejor del gaming'
  and subtitle = 'Descuento de hasta 30% en accesorios gamers';
