-- Rooms identified by secret code
CREATE TABLE public.chat_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  created_by_name TEXT NOT NULL,
  max_participants INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ephemeral room participants (no auth required)
CREATE TABLE public.room_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
  participant_token UUID NOT NULL,
  nickname TEXT NOT NULL,
  is_online BOOLEAN NOT NULL DEFAULT true,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (room_id, participant_token)
);

-- Messages
CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
  member_id UUID REFERENCES public.room_members(id) ON DELETE SET NULL,
  sender_name TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Emoji reactions
CREATE TABLE public.message_reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
  message_id UUID NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.room_members(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (message_id, member_id, emoji)
);

-- Read receipts
CREATE TABLE public.message_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
  message_id UUID NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.room_members(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (message_id, member_id)
);

-- Typing indicator state
CREATE TABLE public.typing_states (
  room_id UUID NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.room_members(id) ON DELETE CASCADE,
  is_typing BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, member_id)
);

-- Indexes for performance
CREATE INDEX idx_chat_rooms_code ON public.chat_rooms(code);
CREATE INDEX idx_room_members_room_id ON public.room_members(room_id);
CREATE INDEX idx_chat_messages_room_created ON public.chat_messages(room_id, created_at DESC);
CREATE INDEX idx_message_reactions_message_id ON public.message_reactions(message_id);
CREATE INDEX idx_message_reads_message_id ON public.message_reads(message_id);
CREATE INDEX idx_typing_states_room_id ON public.typing_states(room_id);

-- Validation trigger: enforce room capacity
CREATE OR REPLACE FUNCTION public.enforce_room_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_count INTEGER;
  room_limit INTEGER;
BEGIN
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

CREATE TRIGGER trg_enforce_room_capacity
BEFORE INSERT ON public.room_members
FOR EACH ROW
EXECUTE FUNCTION public.enforce_room_capacity();

-- Keep only latest 100 messages per room
CREATE OR REPLACE FUNCTION public.trim_room_messages()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.chat_messages
  WHERE room_id = NEW.room_id
    AND id NOT IN (
      SELECT id
      FROM public.chat_messages
      WHERE room_id = NEW.room_id
      ORDER BY created_at DESC
      LIMIT 100
    );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_trim_room_messages
AFTER INSERT ON public.chat_messages
FOR EACH ROW
EXECUTE FUNCTION public.trim_room_messages();

-- Simple touch function for updated timestamps
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Enable RLS
ALTER TABLE public.chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.typing_states ENABLE ROW LEVEL SECURITY;

-- Public room-code based app policies (no login/signup)
CREATE POLICY "Public can read rooms"
ON public.chat_rooms
FOR SELECT
USING (true);

CREATE POLICY "Public can create rooms"
ON public.chat_rooms
FOR INSERT
WITH CHECK (char_length(code) BETWEEN 4 AND 16);

CREATE POLICY "Public can update room activity"
ON public.chat_rooms
FOR UPDATE
USING (true)
WITH CHECK (true);

CREATE POLICY "Public can read room members"
ON public.room_members
FOR SELECT
USING (true);

CREATE POLICY "Public can join room"
ON public.room_members
FOR INSERT
WITH CHECK (char_length(nickname) BETWEEN 1 AND 32);

CREATE POLICY "Public can update own presence"
ON public.room_members
FOR UPDATE
USING (true)
WITH CHECK (true);

CREATE POLICY "Public can read messages"
ON public.chat_messages
FOR SELECT
USING (true);

CREATE POLICY "Public can send message"
ON public.chat_messages
FOR INSERT
WITH CHECK (char_length(content) BETWEEN 1 AND 1000);

CREATE POLICY "Public can read reactions"
ON public.message_reactions
FOR SELECT
USING (true);

CREATE POLICY "Public can react"
ON public.message_reactions
FOR INSERT
WITH CHECK (char_length(emoji) BETWEEN 1 AND 8);

CREATE POLICY "Public can remove reaction"
ON public.message_reactions
FOR DELETE
USING (true);

CREATE POLICY "Public can read receipts"
ON public.message_reads
FOR SELECT
USING (true);

CREATE POLICY "Public can add read receipt"
ON public.message_reads
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Public can read typing"
ON public.typing_states
FOR SELECT
USING (true);

CREATE POLICY "Public can upsert typing"
ON public.typing_states
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Public can update typing"
ON public.typing_states
FOR UPDATE
USING (true)
WITH CHECK (true);

-- Enable realtime for all chat tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.room_members;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reads;
ALTER PUBLICATION supabase_realtime ADD TABLE public.typing_states;