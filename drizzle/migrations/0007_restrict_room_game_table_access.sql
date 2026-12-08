REVOKE ALL ON TABLE public.room_games FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.room_games TO service_role;