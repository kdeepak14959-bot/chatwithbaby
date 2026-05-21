-- Enable cron extension for scheduled cleanup tasks
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Expand allowed message types for media support
ALTER TABLE public.chat_messages
DROP CONSTRAINT IF EXISTS chat_messages_message_type_check;

ALTER TABLE public.chat_messages
ADD CONSTRAINT chat_messages_message_type_check
CHECK (message_type IN ('text', 'love_ping', 'image', 'voice_note'));

-- Create media bucket for image + voice notes
INSERT INTO storage.buckets (id, name, public)
VALUES ('chat-media', 'chat-media', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies (room-scoped path convention: {room_id}/{message_id}/{file})
CREATE POLICY "Anon can upload chat media"
ON storage.objects
FOR INSERT
TO anon
WITH CHECK (
  bucket_id = 'chat-media'
  AND EXISTS (
    SELECT 1
    FROM public.chat_rooms r
    WHERE r.id::text = split_part(name, '/', 1)
  )
);

CREATE POLICY "Anon can read chat media"
ON storage.objects
FOR SELECT
TO anon
USING (
  bucket_id = 'chat-media'
  AND EXISTS (
    SELECT 1
    FROM public.chat_rooms r
    WHERE r.id::text = split_part(name, '/', 1)
  )
);

CREATE POLICY "Anon can delete chat media"
ON storage.objects
FOR DELETE
TO anon
USING (
  bucket_id = 'chat-media'
  AND EXISTS (
    SELECT 1
    FROM public.chat_rooms r
    WHERE r.id::text = split_part(name, '/', 1)
  )
);

-- Helper: remove media object when its chat message is deleted
CREATE OR REPLACE FUNCTION public.cleanup_chat_media_on_message_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
  media_path TEXT;
BEGIN
  IF OLD.message_type IN ('image', 'voice_note') THEN
    media_path := NULLIF(COALESCE(OLD.metadata->>'storage_path', ''), '');

    IF media_path IS NOT NULL THEN
      DELETE FROM storage.objects
      WHERE bucket_id = 'chat-media'
        AND name = media_path;
    END IF;
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_cleanup_chat_media_on_message_delete ON public.chat_messages;

CREATE TRIGGER trg_cleanup_chat_media_on_message_delete
BEFORE DELETE ON public.chat_messages
FOR EACH ROW
EXECUTE FUNCTION public.cleanup_chat_media_on_message_delete();

-- 24h message expiry
CREATE OR REPLACE FUNCTION public.delete_expired_chat_messages()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.chat_messages
  WHERE created_at < now() - interval '24 hours';

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

-- 7-day inactive room expiry (cascades to room-linked data)
CREATE OR REPLACE FUNCTION public.delete_inactive_rooms()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.chat_rooms
  WHERE last_active_at < now() - interval '7 days';

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

-- Recreate scheduled jobs safely
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-expired-chat-messages') THEN
    PERFORM cron.unschedule('cleanup-expired-chat-messages');
  END IF;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-inactive-chat-rooms') THEN
    PERFORM cron.unschedule('cleanup-inactive-chat-rooms');
  END IF;
END
$$;

-- Run message cleanup every 15 minutes
SELECT cron.schedule(
  'cleanup-expired-chat-messages',
  '*/15 * * * *',
  $$SELECT public.delete_expired_chat_messages();$$
);

-- Run inactive-room cleanup hourly
SELECT cron.schedule(
  'cleanup-inactive-chat-rooms',
  '0 * * * *',
  $$SELECT public.delete_inactive_rooms();$$
);