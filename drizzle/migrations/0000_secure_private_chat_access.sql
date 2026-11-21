CREATE OR REPLACE FUNCTION public.is_room_member(_room_id uuid, _participant_token uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.room_members
    WHERE room_id = _room_id
      AND participant_token = _participant_token
  );
$$;

CREATE OR REPLACE FUNCTION public.get_room_by_code(_code text, _participant_token uuid)
RETURNS SETOF public.chat_rooms
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.chat_rooms
  WHERE code = upper(trim(_code))
    AND char_length(_code) BETWEEN 4 AND 16
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.can_access_chat_media(_object_name text, _participant_token uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_room_member((split_part(_object_name, '/', 1))::uuid, _participant_token);
$$;

DROP POLICY IF EXISTS "Public can read messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Public can send message" ON public.chat_messages;
CREATE POLICY "Room members can read messages"
ON public.chat_messages
FOR SELECT
TO anon, authenticated
USING (public.is_room_member(room_id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid));
CREATE POLICY "Room members can send messages"
ON public.chat_messages
FOR INSERT
TO anon, authenticated
WITH CHECK (
  public.is_room_member(room_id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid)
  AND member_id IN (
    SELECT id FROM public.room_members
    WHERE participant_token = (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid
      AND room_id = chat_messages.room_id
  )
);
CREATE POLICY "Members can clear room messages"
ON public.chat_messages
FOR DELETE
TO anon, authenticated
USING (public.is_room_member(room_id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid));

DROP POLICY IF EXISTS "Public can read rooms" ON public.chat_rooms;
DROP POLICY IF EXISTS "Public can create rooms" ON public.chat_rooms;
DROP POLICY IF EXISTS "Public can update room activity" ON public.chat_rooms;
CREATE POLICY "Members can read rooms"
ON public.chat_rooms
FOR SELECT
TO anon, authenticated
USING (public.is_room_member(id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid));
CREATE POLICY "Visitors can create rooms"
ON public.chat_rooms
FOR INSERT
TO anon, authenticated
WITH CHECK (
  char_length(code) BETWEEN 4 AND 16
  AND char_length(created_by_name) BETWEEN 1 AND 32
  AND max_participants BETWEEN 2 AND 5
);
CREATE POLICY "Members can update room activity"
ON public.chat_rooms
FOR UPDATE
TO anon, authenticated
USING (public.is_room_member(id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid))
WITH CHECK (
  public.is_room_member(id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid)
  AND char_length(code) BETWEEN 4 AND 16
  AND max_participants BETWEEN 2 AND 5
  AND char_length(created_by_name) BETWEEN 1 AND 32
);

DROP POLICY IF EXISTS "Public can read room members" ON public.room_members;
DROP POLICY IF EXISTS "Public can join room" ON public.room_members;
DROP POLICY IF EXISTS "Public can update own presence" ON public.room_members;
CREATE POLICY "Members can read room membership"
ON public.room_members
FOR SELECT
TO anon, authenticated
USING (public.is_room_member(room_id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid));
CREATE POLICY "Visitors can join a room"
ON public.room_members
FOR INSERT
TO anon, authenticated
WITH CHECK (
  char_length(nickname) BETWEEN 1 AND 32
  AND participant_token IS NOT NULL
);
CREATE POLICY "Members can update their presence"
ON public.room_members
FOR UPDATE
TO anon, authenticated
USING (participant_token = (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid)
WITH CHECK (
  participant_token = (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid
  AND char_length(nickname) BETWEEN 1 AND 32
);

DROP POLICY IF EXISTS "Public can read receipts" ON public.message_reads;
DROP POLICY IF EXISTS "Public can add read receipt" ON public.message_reads;
CREATE POLICY "Members can read room receipts"
ON public.message_reads
FOR SELECT
TO anon, authenticated
USING (public.is_room_member(room_id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid));
CREATE POLICY "Members can add their own receipts"
ON public.message_reads
FOR INSERT
TO anon, authenticated
WITH CHECK (
  public.is_room_member(room_id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid)
  AND member_id IN (
    SELECT id FROM public.room_members
    WHERE participant_token = (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid
      AND room_id = message_reads.room_id
  )
);

DROP POLICY IF EXISTS "Public can read typing" ON public.typing_states;
DROP POLICY IF EXISTS "Public can insert typing" ON public.typing_states;
DROP POLICY IF EXISTS "Public can update typing" ON public.typing_states;
CREATE POLICY "Members can read room typing"
ON public.typing_states
FOR SELECT
TO anon, authenticated
USING (public.is_room_member(room_id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid));
CREATE POLICY "Members can add their typing state"
ON public.typing_states
FOR INSERT
TO anon, authenticated
WITH CHECK (
  public.is_room_member(room_id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid)
  AND member_id IN (
    SELECT id FROM public.room_members
    WHERE participant_token = (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid
      AND room_id = typing_states.room_id
  )
);
CREATE POLICY "Members can update their typing state"
ON public.typing_states
FOR UPDATE
TO anon, authenticated
USING (
  member_id IN (
    SELECT id FROM public.room_members
    WHERE participant_token = (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid
      AND room_id = typing_states.room_id
  )
)
WITH CHECK (
  member_id IN (
    SELECT id FROM public.room_members
    WHERE participant_token = (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid
      AND room_id = typing_states.room_id
  )
);

DROP POLICY IF EXISTS "Public can read reactions" ON public.message_reactions;
DROP POLICY IF EXISTS "Public can react" ON public.message_reactions;
DROP POLICY IF EXISTS "Public can remove reaction" ON public.message_reactions;
CREATE POLICY "Members can read room reactions"
ON public.message_reactions
FOR SELECT
TO anon, authenticated
USING (public.is_room_member(room_id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid));
CREATE POLICY "Members can add their reactions"
ON public.message_reactions
FOR INSERT
TO anon, authenticated
WITH CHECK (
  public.is_room_member(room_id, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid)
  AND member_id IN (
    SELECT id FROM public.room_members
    WHERE participant_token = (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid
      AND room_id = message_reactions.room_id
  )
);
CREATE POLICY "Members can remove their reactions"
ON public.message_reactions
FOR DELETE
TO anon, authenticated
USING (
  member_id IN (
    SELECT id FROM public.room_members
    WHERE participant_token = (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid
      AND room_id = message_reactions.room_id
  )
);

DROP POLICY IF EXISTS "Public can read chat media" ON storage.objects;
DROP POLICY IF EXISTS "Public can upload chat media" ON storage.objects;
DROP POLICY IF EXISTS "Public can delete chat media" ON storage.objects;
CREATE POLICY "Room members can download chat media"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'chat-media'
  AND public.can_access_chat_media(name, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid)
);
CREATE POLICY "Room members can upload chat media"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (
  bucket_id = 'chat-media'
  AND public.can_access_chat_media(name, (current_setting('request.headers', true)::jsonb ->> 'x-participant-token')::uuid)
);
CREATE POLICY "No direct chat media deletion"
ON storage.objects
FOR DELETE
TO anon, authenticated
USING (false);