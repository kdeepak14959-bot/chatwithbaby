ALTER TABLE public.chat_rooms
DROP CONSTRAINT IF EXISTS chat_rooms_theme_check;

ALTER TABLE public.chat_rooms
ADD CONSTRAINT chat_rooms_theme_check
CHECK (theme IN ('classic', 'romantic', 'midnight', 'secret'));