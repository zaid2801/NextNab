-- Allow riders to read the delivery address contact details for orders
-- they have accepted.
DROP POLICY IF EXISTS "addresses rider read" ON public.addresses;
CREATE POLICY "addresses rider read" ON public.addresses FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.orders o
        JOIN public.delivery_assignments d ON d.order_id = o.id
        JOIN public.riders r ON r.id = d.rider_id
       WHERE o.address_id = addresses.id
         AND r.user_id = auth.uid()
         AND d.accepted_at IS NOT NULL
    )
  );
