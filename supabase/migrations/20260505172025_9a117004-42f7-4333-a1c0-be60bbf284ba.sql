ALTER TABLE public.chat_rooms
ADD COLUMN IF NOT EXISTS theme text NOT NULL DEFAULT 'classic';

ALTER TABLE public.chat_rooms
DROP CONSTRAINT IF EXISTS chat_rooms_theme_check;

ALTER TABLE public.chat_rooms
ADD CONSTRAINT chat_rooms_theme_check
CHECK (theme IN ('classic', 'romantic', 'midnight'));

ALTER TABLE public.chat_messages
ADD COLUMN IF NOT EXISTS message_type text NOT NULL DEFAULT 'text';

ALTER TABLE public.chat_messages
DROP CONSTRAINT IF EXISTS chat_messages_message_type_check;

ALTER TABLE public.chat_messages
ADD CONSTRAINT chat_messages_message_type_check
CHECK (message_type IN ('text', 'love_ping'));

ALTER TABLE public.chat_messages
ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;