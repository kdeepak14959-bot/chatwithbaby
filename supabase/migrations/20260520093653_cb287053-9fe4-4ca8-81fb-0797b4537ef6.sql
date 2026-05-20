CREATE OR REPLACE FUNCTION public.enforce_room_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_count INTEGER;
  room_limit INTEGER;
BEGIN
  -- Allow reconnects for participants that already have a membership row in this room.
  -- This is hit during UPSERT attempts before conflict resolution.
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
    AND m.is_online = true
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