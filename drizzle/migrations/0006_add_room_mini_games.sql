CREATE TABLE public.room_games (
  room_id uuid NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
  game_type text NOT NULL CHECK (game_type IN ('tic-tac-toe', 'truth-or-dare')),
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, game_type)
);

GRANT ALL ON public.room_games TO service_role;

ALTER TABLE public.room_games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role manages room games"
ON public.room_games
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.get_room_game(_room_id uuid, _game_type text, _participant_token uuid)
RETURNS SETOF public.room_games
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _game_type NOT IN ('tic-tac-toe', 'truth-or-dare') THEN
    RAISE EXCEPTION 'Unknown room game';
  END IF;

  IF NOT public.is_room_member(_room_id, _participant_token) THEN
    RAISE EXCEPTION 'Only room members can access games';
  END IF;

  RETURN QUERY
  SELECT * FROM public.room_games
  WHERE room_id = _room_id AND game_type = _game_type;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_room_game(
  _room_id uuid,
  _game_type text,
  _participant_token uuid,
  _state jsonb,
  _expected_version integer
)
RETURNS public.room_games
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  saved_game public.room_games;
BEGIN
  IF _game_type NOT IN ('tic-tac-toe', 'truth-or-dare') THEN
    RAISE EXCEPTION 'Unknown room game';
  END IF;

  IF NOT public.is_room_member(_room_id, _participant_token) THEN
    RAISE EXCEPTION 'Only room members can access games';
  END IF;

  IF jsonb_typeof(_state) <> 'object' OR octet_length(_state::text) > 16384 THEN
    RAISE EXCEPTION 'Invalid game state';
  END IF;

  IF _expected_version < 0 THEN
    RAISE EXCEPTION 'Invalid game version';
  END IF;

  INSERT INTO public.room_games (room_id, game_type, state, version, updated_at)
  VALUES (_room_id, _game_type, _state, 1, now())
  ON CONFLICT (room_id, game_type) DO UPDATE
    SET state = EXCLUDED.state,
        version = public.room_games.version + 1,
        updated_at = now()
    WHERE public.room_games.version = _expected_version
  RETURNING * INTO saved_game;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Game state changed. Refresh and retry.' USING ERRCODE = '40001';
  END IF;

  RETURN saved_game;
END;
$$;

REVOKE ALL ON FUNCTION public.get_room_game(uuid, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_room_game(uuid, text, uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.save_room_game(uuid, text, uuid, jsonb, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_room_game(uuid, text, uuid, jsonb, integer) TO anon, authenticated, service_role;