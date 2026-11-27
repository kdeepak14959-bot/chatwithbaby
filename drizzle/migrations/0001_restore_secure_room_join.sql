DROP POLICY IF EXISTS "Visitors can join a room" ON public.room_members;
CREATE POLICY "Visitors can join a room"
ON public.room_members
FOR INSERT
TO anon, authenticated
WITH CHECK (
  char_length(nickname) BETWEEN 1 AND 32
  AND participant_token IS NOT NULL
);

DROP POLICY IF EXISTS "Members can update their presence" ON public.room_members;
CREATE POLICY "Members can update their presence"
ON public.room_members
FOR UPDATE
TO anon, authenticated
USING (participant_token IS NOT NULL)
WITH CHECK (
  participant_token IS NOT NULL
  AND char_length(nickname) BETWEEN 1 AND 32
);