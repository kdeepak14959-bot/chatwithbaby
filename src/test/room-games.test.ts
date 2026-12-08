import { describe, expect, it } from "vitest";
import {
  completeTruthOrDareTurn,
  createTicTacToeState,
  createTruthOrDareState,
  drawTruthOrDarePrompt,
  isTicTacToeState,
  playTicTacToeMove,
  rematchTicTacToe,
} from "@/lib/room-games";

const alex = { id: "alex", nickname: "Alex" };
const sam = { id: "sam", nickname: "Sam" };

describe("room mini-game rules", () => {
  it("alternates Tic Tac Toe turns and rejects moves from the other player", () => {
    const started = createTicTacToeState(alex, sam);
    const afterFirstMove = playTicTacToeMove(started, "alex", 0);

    expect(afterFirstMove.currentPlayerId).toBe("sam");
    expect(() => playTicTacToeMove(afterFirstMove, "alex", 1)).toThrow("Wait for your turn.");
  });

  it("records a concrete win once and keeps the score through rematch", () => {
    let state = createTicTacToeState(alex, sam);
    state = playTicTacToeMove(state, "alex", 0);
    state = playTicTacToeMove(state, "sam", 3);
    state = playTicTacToeMove(state, "alex", 1);
    state = playTicTacToeMove(state, "sam", 4);
    state = playTicTacToeMove(state, "alex", 2);

    expect(state.status).toBe("won");
    expect(state.winnerId).toBe("alex");
    expect(state.scores.alex).toBe(1);
    expect(rematchTicTacToe(state)).toMatchObject({
      currentPlayerId: "sam",
      status: "playing",
      round: 2,
      scores: { alex: 1, sam: 0 },
      board: Array(9).fill(null),
    });
  });

  it("recognizes a full-board tie without declaring a winner", () => {
    let state = createTicTacToeState(alex, sam);
    for (const [player, index] of [
      ["alex", 0], ["sam", 1], ["alex", 2], ["sam", 4], ["alex", 3],
      ["sam", 5], ["alex", 7], ["sam", 6], ["alex", 8],
    ] as const) {
      state = playTicTacToeMove(state, player, index);
    }

    expect(state.status).toBe("draw");
    expect(state.winnerId).toBeNull();
    expect(state.scores).toEqual({ alex: 0, sam: 0 });
    expect(isTicTacToeState(state)).toBe(true);
  });

  it("shares a truth or dare prompt and passes the turn after completion", () => {
    const state = createTruthOrDareState(alex, sam);
    const drawn = drawTruthOrDarePrompt(state, "alex", "truth", () => 0);
    const next = completeTruthOrDareTurn(drawn, "alex");

    expect(drawn.prompt?.kind).toBe("truth");
    expect(drawn.prompt?.text).toBe("What tiny thing always makes you smile?");
    expect(next.currentPlayerId).toBe("sam");
    expect(next.turnNumber).toBe(2);
    expect(next.completedPrompts).toBe(1);
    expect(next.prompt).toBeNull();
  });
});