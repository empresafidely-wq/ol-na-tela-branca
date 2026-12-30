CREATE POLICY store_logos_owner_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'store-logos'
    AND EXISTS (
      SELECT 1 FROM public.store_members AS member
      WHERE member.store_id::text = (storage.foldername(objects.name))[1]
        AND member.user_id = (SELECT auth.uid())
        AND member.role = 'owner'
        AND member.status = 'active'
    )
  );

CREATE POLICY store_logos_owner_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'store-logos'
    AND EXISTS (
      SELECT 1 FROM public.store_members AS member
      WHERE member.store_id::text = (storage.foldername(objects.name))[1]
        AND member.user_id = (SELECT auth.uid())
        AND member.role = 'owner'
        AND member.status = 'active'
    )
  );

CREATE POLICY store_logos_owner_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'store-logos'
    AND EXISTS (
      SELECT 1 FROM public.store_members AS member
      WHERE member.store_id::text = (storage.foldername(objects.name))[1]
        AND member.user_id = (SELECT auth.uid())
        AND member.role = 'owner'
        AND member.status = 'active'
    )
  )
  WITH CHECK (
    bucket_id = 'store-logos'
    AND EXISTS (
      SELECT 1 FROM public.store_members AS member
      WHERE member.store_id::text = (storage.foldername(objects.name))[1]
        AND member.user_id = (SELECT auth.uid())
        AND member.role = 'owner'
        AND member.status = 'active'
    )
  );

CREATE POLICY store_logos_owner_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'store-logos'
    AND EXISTS (
      SELECT 1 FROM public.store_members AS member
      WHERE member.store_id::text = (storage.foldername(objects.name))[1]
        AND member.user_id = (SELECT auth.uid())
        AND member.role = 'owner'
        AND member.status = 'active'
    )
  );