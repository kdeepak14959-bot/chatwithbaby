-- Replace permissive room update policy
DROP POLICY IF EXISTS "Public can update room activity" ON public.chat_rooms;
CREATE POLICY "Public can update room activity"
ON public.chat_rooms
FOR UPDATE
USING (char_length(code) BETWEEN 4 AND 16)
WITH CHECK (
  char_length(code) BETWEEN 4 AND 16
  AND max_participants BETWEEN 2 AND 5
  AND char_length(created_by_name) BETWEEN 1 AND 32
);

-- Replace permissive member update policy
DROP POLICY IF EXISTS "Public can update own presence" ON public.room_members;
CREATE POLICY "Public can update own presence"
ON public.room_members
FOR UPDATE
USING (
  char_length(nickname) BETWEEN 1 AND 32
  AND participant_token IS NOT NULL
)
WITH CHECK (
  char_length(nickname) BETWEEN 1 AND 32
  AND participant_token IS NOT NULL
);

-- Replace permissive read receipt insert policy
DROP POLICY IF EXISTS "Public can add read receipt" ON public.message_reads;
CREATE POLICY "Public can add read receipt"
ON public.message_reads
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.chat_messages msg
    WHERE msg.id = message_reads.message_id
      AND msg.room_id = message_reads.room_id
  )
  AND EXISTS (
    SELECT 1
    FROM public.room_members rm
    WHERE rm.id = message_reads.member_id
      AND rm.room_id = message_reads.room_id
  )
);

-- Replace permissive typing insert/update policies
DROP POLICY IF EXISTS "Public can upsert typing" ON public.typing_states;
DROP POLICY IF EXISTS "Public can update typing" ON public.typing_states;

CREATE POLICY "Public can insert typing"
ON public.typing_states
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.room_members rm
    WHERE rm.id = typing_states.member_id
      AND rm.room_id = typing_states.room_id
  )
);

CREATE POLICY "Public can update typing"
ON public.typing_states
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.room_members rm
    WHERE rm.id = typing_states.member_id
      AND rm.room_id = typing_states.room_id
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.room_members rm
    WHERE rm.id = typing_states.member_id
      AND rm.room_id = typing_states.room_id
  )
);

-- Restrict trigger helper functions from API execution
REVOKE ALL ON FUNCTION public.enforce_room_capacity() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trim_room_messages() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.touch_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_room_capacity() FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.trim_room_messages() FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.touch_updated_at() FROM anon, authenticated;