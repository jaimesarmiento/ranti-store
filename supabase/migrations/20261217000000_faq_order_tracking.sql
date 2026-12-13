-- Customers can now check their order on /pedido/seguimiento. Only touches the
-- original text, not an edited one.
update public.faqs
set answer = 'Entra a «Seguimiento de pedido», al pie de la página, y escribe tu número de pedido y el correo con el que compraste. Verás si está pagado, en camino o entregado. Si necesitas ayuda, escríbenos desde la página de Contacto.'
where answer = 'Al confirmar tu compra recibes un número de pedido. Con ese número puedes escribirnos por WhatsApp o desde la página de Contacto y te informamos el estado del envío.';
