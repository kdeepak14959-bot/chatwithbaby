REVOKE ALL ON FUNCTION public.can_access_chat_media(text, uuid) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.get_room_by_code(text, uuid) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.is_room_member(uuid, uuid) FROM anon, authenticated;