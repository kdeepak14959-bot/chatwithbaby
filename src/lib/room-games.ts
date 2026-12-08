export type GameType = "tic-tac-toe" | "truth-or-dare";

export type GamePlayer = {
  id: string;
  nickname: string;
};

export type TicTacToeState = {
  players: [GamePlayer, GamePlayer];
  board: Array<string | null>;
  currentPlayerId: string;
  scores: Record<string, number>;
  status: "playing" | "won" | "draw";
  winnerId: string | null;
  round: number;
};

export type TruthOrDareState = {
  players: [GamePlayer, GamePlayer];
  currentPlayerId: string;
  turnNumber: number;
  completedPrompts: number;
  prompt: { kind: "truth" | "dare"; text: string } | null;
};

export type SharedGameState = TicTacToeState | TruthOrDareState;

const winningLines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const truths = [
  "What tiny thing always makes you smile?",
  "What was your first impression of your partner?",
  "Which shared memory would you replay for a day?",
  "What is one little thing you appreciate about your partner?",
  "What song feels like the two of you?",
];

const dares = [
  "Send your partner your silliest selfie face.",
  "Give your partner a three-word compliment.",
  "Make up a tiny celebration dance together.",
  "Send a voice note saying something sweet.",
  "Pick a fun nickname for your partner for the next round.",
];

const createPlayers = (first: GamePlayer, second: GamePlayer): [GamePlayer, GamePlayer] => {
  if (!first.id || !second.id || first.id === second.id) {
    throw new Error("Choose two different room members to play.");
  }
  return [first, second];
};

export function createTicTacToeState(
  first: GamePlayer,
  second: GamePlayer,
  scores: Record<string, number> = {},
  round = 1,
): TicTacToeState {
  const players = createPlayers(first, second);
  return {
    players,
    board: Array.from({ length: 9 }, () => null),
    currentPlayerId: players[0].id,
    scores: {
      [players[0].id]: Math.max(0, scores[players[0].id] ?? 0),
      [players[1].id]: Math.max(0, scores[players[1].id] ?? 0),
    },
    status: "playing",
    winnerId: null,
    round,
  };
}

export function playTicTacToeMove(state: TicTacToeState, playerId: string, index: number): TicTacToeState {
  if (state.status !== "playing") throw new Error("This round is already over.");
  if (state.currentPlayerId !== playerId) throw new Error("Wait for your turn.");
  if (!Number.isInteger(index) || index < 0 || index > 8 || state.board[index] !== null) {
    throw new Error("That square is not available.");
  }

  const board = [...state.board];
  board[index] = playerId;
  const winningLine = winningLines.some(([a, b, c]) => board[a] !== null && board[a] === board[b] && board[b] === board[c]);

  if (winningLine) {
    return {
      ...state,
      board,
      status: "won",
      winnerId: playerId,
      scores: { ...state.scores, [playerId]: (state.scores[playerId] ?? 0) + 1 },
    };
  }

  if (board.every((square) => square !== null)) {
    return { ...state, board, status: "draw", winnerId: null };
  }

  const nextPlayer = state.players.find((player) => player.id !== playerId);
  if (!nextPlayer) throw new Error("Could not find the next player.");
  return { ...state, board, currentPlayerId: nextPlayer.id };
}

export function rematchTicTacToe(state: TicTacToeState): TicTacToeState {
  if (state.status === "playing") throw new Error("Finish this round before starting a rematch.");
  const previousStarter = state.currentPlayerId;
  const nextStarter = state.players.find((player) => player.id !== previousStarter) ?? state.players[0];
  return {
    ...createTicTacToeState(state.players[0], state.players[1], state.scores, state.round + 1),
    currentPlayerId: nextStarter.id,
  };
}

export function createTruthOrDareState(first: GamePlayer, second: GamePlayer): TruthOrDareState {
  const players = createPlayers(first, second);
  return {
    players,
    currentPlayerId: players[0].id,
    turnNumber: 1,
    completedPrompts: 0,
    prompt: null,
  };
}

export function drawTruthOrDarePrompt(
  state: TruthOrDareState,
  playerId: string,
  kind: "truth" | "dare",
  random: () => number = Math.random,
): TruthOrDareState {
  if (state.currentPlayerId !== playerId) throw new Error("Wait for your turn.");
  if (state.prompt) throw new Error("Finish the current prompt first.");
  const prompts = kind === "truth" ? truths : dares;
  const index = Math.min(prompts.length - 1, Math.floor(random() * prompts.length));
  return { ...state, prompt: { kind, text: prompts[index] } };
}

export function completeTruthOrDareTurn(state: TruthOrDareState, playerId: string): TruthOrDareState {
  if (state.currentPlayerId !== playerId) throw new Error("Wait for your turn.");
  if (!state.prompt) throw new Error("Choose a truth or dare first.");
  const nextPlayer = state.players.find((player) => player.id !== playerId);
  if (!nextPlayer) throw new Error("Could not find the next player.");
  return {
    ...state,
    currentPlayerId: nextPlayer.id,
    turnNumber: state.turnNumber + 1,
    completedPrompts: state.completedPrompts + 1,
    prompt: null,
  };
}

export function isTicTacToeState(value: unknown): value is TicTacToeState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<TicTacToeState>;
  return (
    Array.isArray(state.players) && state.players.length === 2 &&
    Array.isArray(state.board) && state.board.length === 9 &&
    (state.status === "playing" || state.status === "won" || state.status === "draw") &&
    typeof state.currentPlayerId === "string" && typeof state.scores === "object" && state.scores !== null
  );
}

export function isTruthOrDareState(value: unknown): value is TruthOrDareState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<TruthOrDareState>;
  return (
    Array.isArray(state.players) && state.players.length === 2 &&
    typeof state.currentPlayerId === "string" && Number.isInteger(state.turnNumber) &&
    Number.isInteger(state.completedPrompts) &&
    (state.prompt === null || (
      typeof state.prompt === "object" &&
      (state.prompt.kind === "truth" || state.prompt.kind === "dare") &&
      typeof state.prompt.text === "string"
    ))
  );
}