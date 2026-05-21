REVOKE ALL ON FUNCTION public.cleanup_chat_media_on_message_delete() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cleanup_chat_media_on_message_delete() FROM anon, authenticated;

REVOKE ALL ON FUNCTION public.delete_expired_chat_messages() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_expired_chat_messages() FROM anon, authenticated;

REVOKE ALL ON FUNCTION public.delete_inactive_rooms() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_inactive_rooms() FROM anon, authenticated;