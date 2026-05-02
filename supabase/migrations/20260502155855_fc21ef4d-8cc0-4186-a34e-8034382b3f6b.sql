DROP POLICY IF EXISTS "Public can remove reaction" ON public.message_reactions;

CREATE POLICY "Public can remove reaction"
ON public.message_reactions
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.room_members rm
    WHERE rm.id = message_reactions.member_id
      AND rm.room_id = message_reactions.room_id
  )
);