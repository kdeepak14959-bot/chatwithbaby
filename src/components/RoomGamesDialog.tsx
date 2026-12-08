import { useCallback, useEffect, useMemo, useState } from "react";
import { Gamepad2, Heart, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Tables } from "@/integrations/supabase/types";
import {
  completeTruthOrDareTurn,
  createTicTacToeState,
  createTruthOrDareState,
  drawTruthOrDarePrompt,
  isTicTacToeState,
  isTruthOrDareState,
  playTicTacToeMove,
  rematchTicTacToe,
  type GamePlayer,
  type GameType,
  type SharedGameState,
  type TicTacToeState,
  type TruthOrDareState,
} from "@/lib/room-games";

type RoomMember = Tables<"room_members">;
type SavedGame = { state: SharedGameState; version: number };

type RoomGamesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: RoomMember[];
  currentMemberId: string;
  refreshSignal: number;
  onLoadGame: (gameType: GameType) => Promise<SavedGame | null>;
  onSaveGame: (gameType: GameType, state: SharedGameState, expectedVersion: number) => Promise<SavedGame>;
};

const gameOptions: Array<{ id: GameType; label: string; emoji: string }> = [
  { id: "tic-tac-toe", label: "Tic Tac Toe", emoji: "⭕" },
  { id: "truth-or-dare", label: "Truth or Dare", emoji: "💌" },
];

function asGamePlayer(member: RoomMember): GamePlayer {
  return { id: member.id, nickname: member.nickname };
}

export function RoomGamesDialog({
  open,
  onOpenChange,
  members,
  currentMemberId,
  refreshSignal,
  onLoadGame,
  onSaveGame,
}: RoomGamesDialogProps) {
  const [selectedGame, setSelectedGame] = useState<GameType>("tic-tac-toe");
  const [savedGame, setSavedGame] = useState<SavedGame | null>(null);
  const [opponentId, setOpponentId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);

  const opponents = useMemo(
    () => members.filter((member) => member.id !== currentMemberId),
    [members, currentMemberId],
  );
  const currentPlayer = members.find((member) => member.id === currentMemberId) ?? null;
  const opponent = opponents.find((member) => member.id === opponentId) ?? opponents[0] ?? null;

  useEffect(() => {
    setPortalContainer(document.querySelector(".chat-shell"));
  }, []);

  const reloadGame = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      setSavedGame(await onLoadGame(selectedGame));
    } catch (error) {
      setSavedGame(null);
      setErrorMessage(error instanceof Error ? error.message : "Could not load this game.");
    } finally {
      setIsLoading(false);
    }
  }, [onLoadGame, selectedGame]);

  useEffect(() => {
    if (open) void reloadGame();
  }, [open, refreshSignal, reloadGame]);

  useEffect(() => {
    if (!opponents.some((member) => member.id === opponentId)) {
      setOpponentId(opponents[0]?.id ?? "");
    }
  }, [opponents, opponentId]);

  const saveState = async (nextState: SharedGameState) => {
    setIsSaving(true);
    setErrorMessage("");
    try {
      const saved = await onSaveGame(selectedGame, nextState, savedGame?.version ?? 0);
      setSavedGame(saved);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not save this move.");
      await reloadGame();
    } finally {
      setIsSaving(false);
    }
  };

  const startGame = () => {
    if (!currentPlayer || !opponent) return;
    const players: [GamePlayer, GamePlayer] = [asGamePlayer(currentPlayer), asGamePlayer(opponent)];
    if (selectedGame === "tic-tac-toe") {
      void saveState(createTicTacToeState(players[0], players[1]));
    } else {
      void saveState(createTruthOrDareState(players[0], players[1]));
    }
  };

  const ticState = savedGame?.state && isTicTacToeState(savedGame.state) ? savedGame.state : null;
  const truthState = savedGame?.state && isTruthOrDareState(savedGame.state) ? savedGame.state : null;
  const selectedState = selectedGame === "tic-tac-toe" ? ticState : truthState;
  const malformedState = Boolean(savedGame && !selectedState);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent container={portalContainer} className="room-game-dialog w-[calc(100vw-1rem)] max-w-md gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="room-game-header px-5 pb-4 pt-5 pr-12 text-left sm:px-6 sm:pt-6">
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <DialogTitle className="text-xl">A little playtime</DialogTitle>
          <DialogDescription>Take a sweet break together, right here in your room.</DialogDescription>
        </DialogHeader>

        <div className="room-game-body max-h-[min(74dvh,38rem)] overflow-y-auto px-4 pb-5 sm:px-6 sm:pb-6">
          <div className="room-game-tabs grid grid-cols-2 gap-2" aria-label="Choose a mini game">
            {gameOptions.map((game) => (
              <Button
                key={game.id}
                type="button"
                variant="ghost"
                aria-pressed={selectedGame === game.id}
                onClick={() => setSelectedGame(game.id)}
                className={`room-game-tab h-11 justify-start gap-2 rounded-xl px-3 text-sm ${selectedGame === game.id ? "room-game-tab-active" : ""}`}
              >
                <span aria-hidden="true">{game.emoji}</span>
                <span>{game.label}</span>
              </Button>
            ))}
          </div>

          {errorMessage && (
            <p className="room-game-error mt-3 rounded-xl px-3 py-2 text-sm" role="alert">{errorMessage}</p>
          )}

          {isLoading ? (
            <div className="room-game-empty mt-4 rounded-2xl px-4 py-8 text-center text-sm text-muted-foreground" role="status">
              Opening your game…
            </div>
          ) : malformedState ? (
            <div className="room-game-empty mt-4 rounded-2xl px-4 py-6 text-center">
              <p className="text-sm font-semibold">This game needs a fresh start.</p>
              <Button type="button" className="mt-3 rounded-xl" onClick={startGame} disabled={!opponent || isSaving}>
                Start a new game
              </Button>
            </div>
          ) : !savedGame ? (
            <div className="room-game-empty mt-4 rounded-2xl p-4 sm:p-5">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
                <Heart className="h-4 w-4 text-primary" /> Choose your players
              </div>
              {opponent ? (
                <>
                  <div className="room-game-player-pair grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="room-game-player min-w-0 rounded-xl px-3 py-3">
                      <span className="room-game-avatar">{currentPlayer?.nickname.slice(0, 1).toUpperCase()}</span>
                      <span className="block truncate pt-2 text-sm font-semibold">{currentPlayer?.nickname} <span className="font-normal text-muted-foreground">(you)</span></span>
                    </div>
                    <span className="text-lg" aria-hidden="true">💞</span>
                    <label className="room-game-player min-w-0 rounded-xl px-3 py-3">
                      <span className="block text-[11px] font-medium text-muted-foreground">Play with</span>
                      <select
                        aria-label="Choose your game partner"
                        className="room-game-select mt-1 w-full truncate rounded-md border-0 bg-transparent p-0 text-sm font-semibold text-foreground outline-none"
                        value={opponent?.id ?? ""}
                        onChange={(event) => setOpponentId(event.target.value)}
                      >
                        {opponents.map((member) => <option key={member.id} value={member.id}>{member.nickname}</option>)}
                      </select>
                    </label>
                  </div>
                  <Button type="button" className="room-game-start mt-4 h-11 w-full rounded-xl" onClick={startGame} disabled={isSaving}>
                    <Gamepad2 className="mr-2 h-4 w-4" /> {isSaving ? "Starting…" : "Start playing"}
                  </Button>
                </>
              ) : (
                <p className="px-2 py-4 text-center text-sm leading-relaxed text-muted-foreground">
                  Invite someone to this room first, then you can play together. 💗
                </p>
              )}
            </div>
          ) : selectedGame === "tic-tac-toe" && ticState ? (
            <TicTacToeBoard
              state={ticState}
              currentMemberId={currentMemberId}
              isSaving={isSaving}
              onMove={(index) => {
                try {
                  void saveState(playTicTacToeMove(ticState, currentMemberId, index));
                } catch (error) {
                  setErrorMessage(error instanceof Error ? error.message : "That move is not available.");
                }
              }}
              onRematch={() => {
                try {
                  void saveState(rematchTicTacToe(ticState));
                } catch (error) {
                  setErrorMessage(error instanceof Error ? error.message : "Could not start a rematch.");
                }
              }}
            />
          ) : selectedGame === "truth-or-dare" && truthState ? (
            <TruthOrDareBoard
              state={truthState}
              currentMemberId={currentMemberId}
              isSaving={isSaving}
              onDraw={(kind) => {
                try {
                  void saveState(drawTruthOrDarePrompt(truthState, currentMemberId, kind));
                } catch (error) {
                  setErrorMessage(error instanceof Error ? error.message : "Could not draw a prompt.");
                }
              }}
              onComplete={() => {
                try {
                  void saveState(completeTruthOrDareTurn(truthState, currentMemberId));
                } catch (error) {
                  setErrorMessage(error instanceof Error ? error.message : "Could not complete this turn.");
                }
              }}
            />
          ) : (
            <div className="room-game-empty mt-4 rounded-2xl px-4 py-6 text-center text-sm text-muted-foreground">
              This game has not started yet.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

type TicTacToeBoardProps = {
  state: TicTacToeState;
  currentMemberId: string;
  isSaving: boolean;
  onMove: (index: number) => void;
  onRematch: () => void;
};

function TicTacToeBoard({ state, currentMemberId, isSaving, onMove, onRematch }: TicTacToeBoardProps) {
  const currentPlayer = state.players.find((player) => player.id === state.currentPlayerId);
  const winner = state.players.find((player) => player.id === state.winnerId);
  const isMyTurn = state.currentPlayerId === currentMemberId;
  const markers = ["X", "O"];

  return (
    <section className="mt-4" aria-label="Tic Tac Toe game">
      <div className="room-game-scoreboard grid grid-cols-2 gap-2">
        {state.players.map((player, index) => (
          <div key={player.id} className={`room-game-score rounded-xl px-3 py-2.5 ${state.status === "playing" && player.id === state.currentPlayerId ? "room-game-score-active" : ""}`}>
            <p className="truncate text-xs font-semibold">{player.nickname}{player.id === currentMemberId ? " · you" : ""}</p>
            <p className="mt-1 flex items-baseline gap-1.5"><span className="room-game-marker">{markers[index]}</span><span className="text-lg font-bold">{state.scores[player.id] ?? 0}</span><span className="text-[11px] text-muted-foreground">wins</span></p>
          </div>
        ))}
      </div>

      {state.status === "won" ? (
        <div className="room-game-win mt-3 rounded-xl px-3 py-2.5 text-center" role="status">
          <span className="text-lg" aria-hidden="true">🎉✨</span> <strong>{winner?.nickname} wins this round!</strong>
        </div>
      ) : state.status === "draw" ? (
        <div className="room-game-result mt-3 rounded-xl px-3 py-2.5 text-center" role="status">A perfect tie — you’re evenly matched! 🤝</div>
      ) : (
        <p className="room-game-turn mt-3 rounded-xl px-3 py-2.5 text-center text-sm font-semibold" role="status" aria-live="polite">
          {isMyTurn ? "Your turn — make a move ✨" : `${currentPlayer?.nickname ?? "Your partner"} is up 💗`}
        </p>
      )}

      <div className="room-game-board mx-auto mt-4 grid w-full max-w-[18rem] grid-cols-3 gap-2" role="grid" aria-label="Tic Tac Toe board">
        {state.board.map((cell, index) => {
          const markerIndex = state.players.findIndex((player) => player.id === cell);
          return (
            <Button
              key={index}
              type="button"
              variant="ghost"
              role="gridcell"
              aria-label={`Square ${index + 1}${cell ? `, ${state.players[markerIndex]?.nickname ?? "occupied"}` : ", empty"}`}
              disabled={isSaving || state.status !== "playing" || !isMyTurn || cell !== null}
              onClick={() => onMove(index)}
              className={`room-game-square aspect-square h-auto rounded-2xl p-0 text-3xl font-bold ${cell ? "room-game-square-filled" : ""} ${cell === currentMemberId ? "room-game-square-mine" : ""}`}
            >
              {markerIndex >= 0 ? markers[markerIndex] : ""}
            </Button>
          );
        })}
      </div>

      {state.status !== "playing" && (
        <Button type="button" className="room-game-start mt-4 h-11 w-full rounded-xl" onClick={onRematch} disabled={isSaving}>
          <RotateCcw className="mr-2 h-4 w-4" /> {isSaving ? "Saving…" : "Rematch"}
        </Button>
      )}
      <p className="mt-3 text-center text-[11px] text-muted-foreground">Round {state.round} · first to more wins keeps the crown 👑</p>
    </section>
  );
}

type TruthOrDareBoardProps = {
  state: TruthOrDareState;
  currentMemberId: string;
  isSaving: boolean;
  onDraw: (kind: "truth" | "dare") => void;
  onComplete: () => void;
};

function TruthOrDareBoard({ state, currentMemberId, isSaving, onDraw, onComplete }: TruthOrDareBoardProps) {
  const currentPlayer = state.players.find((player) => player.id === state.currentPlayerId);
  const isMyTurn = state.currentPlayerId === currentMemberId;

  return (
    <section className="mt-4" aria-label="Truth or Dare game">
      <div className="room-game-scoreboard grid grid-cols-2 gap-2">
        {state.players.map((player) => (
          <div key={player.id} className={`room-game-score rounded-xl px-3 py-2.5 ${player.id === state.currentPlayerId ? "room-game-score-active" : ""}`}>
            <p className="truncate text-xs font-semibold">{player.nickname}{player.id === currentMemberId ? " · you" : ""}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{player.id === state.currentPlayerId ? "Up next 💌" : "On deck"}</p>
          </div>
        ))}
      </div>

      <div className="room-game-turn mt-3 rounded-xl px-3 py-2.5 text-center text-sm font-semibold" role="status" aria-live="polite">
        {isMyTurn ? `Your turn, ${currentPlayer?.nickname ?? "sweetheart"} 💗` : `Waiting for ${currentPlayer?.nickname ?? "your partner"}…`}
        <span className="block pt-0.5 text-[11px] font-normal text-muted-foreground">Prompt {state.turnNumber} · {state.completedPrompts} completed</span>
      </div>

      {state.prompt ? (
        <div className="room-game-prompt mt-4 rounded-2xl px-5 py-6 text-center">
          <span className="text-3xl" aria-hidden="true">{state.prompt.kind === "truth" ? "🤍" : "✨"}</span>
          <p className="mt-3 text-[11px] font-bold uppercase text-primary">{state.prompt.kind}</p>
          <p className="mt-2 text-base font-semibold leading-relaxed">{state.prompt.text}</p>
          <Button type="button" className="room-game-start mt-5 h-11 w-full rounded-xl" onClick={onComplete} disabled={isSaving || !isMyTurn}>
            <Heart className="mr-2 h-4 w-4" /> {isSaving ? "Saving…" : "Done — pass the turn"}
          </Button>
        </div>
      ) : (
        <div className="room-game-empty mt-4 rounded-2xl px-4 py-5 text-center">
          <Sparkles className="mx-auto h-5 w-5 text-primary" />
          <p className="mt-2 text-sm font-semibold">{isMyTurn ? "Pick your next little adventure" : "A little surprise is coming"}</p>
          <p className="mt-1 text-xs text-muted-foreground">Choose a truth or a playful dare.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" className="room-game-choice h-11 rounded-xl" onClick={() => onDraw("truth")} disabled={isSaving || !isMyTurn}>
              🤍 Truth
            </Button>
            <Button type="button" className="room-game-start h-11 rounded-xl" onClick={() => onDraw("dare")} disabled={isSaving || !isMyTurn}>
              ✨ Dare
            </Button>
          </div>
        </div>
      )}
      <p className="mt-3 text-center text-[11px] text-muted-foreground">Keep it sweet, keep it fun. 💞</p>
    </section>
  );
}