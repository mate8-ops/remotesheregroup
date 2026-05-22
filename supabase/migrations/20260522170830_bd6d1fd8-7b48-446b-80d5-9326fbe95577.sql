-- Allow sellers to insert/update/delete their own products
CREATE POLICY "Sellers insert own products"
  ON public.products
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'seller'::app_role)
    AND created_by = auth.uid()
  );

CREATE POLICY "Sellers update own products"
  ON public.products
  FOR UPDATE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'seller'::app_role)
    AND created_by = auth.uid()
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'seller'::app_role)
    AND created_by = auth.uid()
  );

CREATE POLICY "Sellers delete own products"
  ON public.products
  FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'seller'::app_role)
    AND created_by = auth.uid()
  );

-- Allow admins to list/manage roles for any user (needed for the admin Users panel)
CREATE POLICY "Admins insert roles"
  ON public.user_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins delete roles"
  ON public.user_roles
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));