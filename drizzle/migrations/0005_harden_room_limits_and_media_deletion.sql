CREATE OR REPLACE FUNCTION public.enforce_room_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  current_count integer;
  room_limit integer;
BEGIN
  -- Returning members retain their existing place without being counted again.
  IF EXISTS (
    SELECT 1
    FROM public.room_members existing_member
    WHERE existing_member.room_id = NEW.room_id
      AND existing_member.participant_token = NEW.participant_token
  ) THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*), r.max_participants
  INTO current_count, room_limit
  FROM public.room_members m
  JOIN public.chat_rooms r ON r.id = m.room_id
  WHERE m.room_id = NEW.room_id
  GROUP BY r.max_participants;

  IF room_limit IS NULL THEN
    SELECT max_participants INTO room_limit
    FROM public.chat_rooms
    WHERE id = NEW.room_id;
    current_count := 0;
  END IF;

  IF current_count >= room_limit THEN
    RAISE EXCEPTION 'Room is full (max % participants)', room_limit;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trim_room_messages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
BEGIN
  -- Message expiry is handled by the existing 24-hour cleanup; inserts never remove history.
  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS "Public can update room activity" ON public.chat_rooms;

DROP POLICY IF EXISTS "Anon can delete chat media" ON storage.objects;
DROP POLICY IF EXISTS "Public can delete chat media" ON storage.objects;