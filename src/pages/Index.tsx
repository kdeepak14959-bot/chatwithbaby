import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { MessageCircleHeart, Send, Users } from "lucide-react";

type ChatRoom = Tables<"chat_rooms">;
type RoomMember = Tables<"room_members">;
type ChatMessage = Tables<"chat_messages">;
type MessageReaction = Tables<"message_reactions">;
type MessageRead = Tables<"message_reads">;
type TypingState = Tables<"typing_states">;

const nameSchema = z.string().trim().min(1).max(32);
const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{4,16}$/);
const messageSchema = z.string().trim().min(1).max(1000);

const EMOJIS = ["❤️", "👍", "😂", "🔥", "🥰"];
const TOKEN_KEY = "private-chat-participant-token";

const getParticipantToken = () => {
  const existing = localStorage.getItem(TOKEN_KEY);
  if (existing) return existing;
  const token = crypto.randomUUID();
  localStorage.setItem(TOKEN_KEY, token);
  return token;
};

const generateCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 })
    .map(() => chars[Math.floor(Math.random() * chars.length)])
    .join("");
};

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const Index = () => {
  const [tab, setTab] = useState<"join" | "create">("join");
  const [displayName, setDisplayName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [customCode, setCustomCode] = useState("");
  const [isCreatingRandom, setIsCreatingRandom] = useState(true);
  const [draft, setDraft] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const [currentRoom, setCurrentRoom] = useState<ChatRoom | null>(null);
  const [currentMember, setCurrentMember] = useState<RoomMember | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<MessageReaction[]>([]);
  const [reads, setReads] = useState<MessageRead[]>([]);
  const [typingStates, setTypingStates] = useState<TypingState[]>([]);

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  const participantToken = useMemo(getParticipantToken, []);

  const inRoom = Boolean(currentRoom && currentMember);

  const typingNames = useMemo(() => {
    if (!currentMember) return [];
    const memberById = new Map(members.map((m) => [m.id, m.nickname]));
    const now = Date.now();
    return typingStates
      .filter(
        (t) =>
          t.is_typing &&
          t.member_id !== currentMember.id &&
          now - new Date(t.updated_at).getTime() < 6000,
      )
      .map((t) => memberById.get(t.member_id))
      .filter((name): name is string => Boolean(name));
  }, [typingStates, currentMember, members]);

  const readCountByMessage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const read of reads) {
      counts.set(read.message_id, (counts.get(read.message_id) ?? 0) + 1);
    }
    return counts;
  }, [reads]);

  const bindRealtime = (roomId: string) => {
    channelRef.current?.unsubscribe();

    const channel = supabase
      .channel(`room-${roomId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "room_members", filter: `room_id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType === "DELETE") {
            setMembers((prev) => prev.filter((m) => m.id !== (payload.old as RoomMember).id));
            return;
          }
          const incoming = payload.new as RoomMember;
          setMembers((prev) => {
            const without = prev.filter((m) => m.id !== incoming.id);
            return [...without, incoming].sort((a, b) => a.nickname.localeCompare(b.nickname));
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType !== "INSERT") return;
          const incoming = payload.new as ChatMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming].slice(-100);
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "message_reactions", filter: `room_id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType === "DELETE") {
            setReactions((prev) => prev.filter((r) => r.id !== (payload.old as MessageReaction).id));
            return;
          }
          const incoming = payload.new as MessageReaction;
          setReactions((prev) => {
            const without = prev.filter((r) => r.id !== incoming.id);
            return [...without, incoming];
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "message_reads", filter: `room_id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType !== "INSERT") return;
          const incoming = payload.new as MessageRead;
          setReads((prev) => (prev.some((r) => r.id === incoming.id) ? prev : [...prev, incoming]));
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "typing_states", filter: `room_id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType === "DELETE") return;
          const incoming = payload.new as TypingState;
          setTypingStates((prev) => {
            const without = prev.filter((t) => !(t.room_id === incoming.room_id && t.member_id === incoming.member_id));
            return [...without, incoming];
          });
        },
      )
      .subscribe();

    channelRef.current = channel;
  };

  const loadRoomData = async (roomId: string) => {
    const [membersRes, messagesRes, reactionsRes, readsRes, typingRes] = await Promise.all([
      supabase.from("room_members").select("*").eq("room_id", roomId).order("joined_at", { ascending: true }),
      supabase.from("chat_messages").select("*").eq("room_id", roomId).order("created_at", { ascending: true }).limit(100),
      supabase.from("message_reactions").select("*").eq("room_id", roomId),
      supabase.from("message_reads").select("*").eq("room_id", roomId),
      supabase.from("typing_states").select("*").eq("room_id", roomId),
    ]);

    if (membersRes.error || messagesRes.error || reactionsRes.error || readsRes.error || typingRes.error) {
      throw new Error("Failed to load room data");
    }

    setMembers(membersRes.data ?? []);
    setMessages(messagesRes.data ?? []);
    setReactions(reactionsRes.data ?? []);
    setReads(readsRes.data ?? []);
    setTypingStates(typingRes.data ?? []);
  };

  const setTyping = async (typing: boolean) => {
    if (!currentRoom || !currentMember) return;
    await supabase.from("typing_states").upsert(
      {
        room_id: currentRoom.id,
        member_id: currentMember.id,
        is_typing: typing,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "room_id,member_id" },
    );
  };

  const joinRoomByCode = async (codeInput: string) => {
    const code = roomCodeSchema.parse(codeInput);
    const nickname = nameSchema.parse(displayName);

    const roomRes = await supabase.from("chat_rooms").select("*").eq("code", code).maybeSingle();
    if (roomRes.error) throw roomRes.error;
    if (!roomRes.data) throw new Error("Room not found");

    const joinRes = await supabase
      .from("room_members")
      .upsert(
        {
          room_id: roomRes.data.id,
          participant_token: participantToken,
          nickname,
          is_online: true,
          last_seen_at: new Date().toISOString(),
        },
        { onConflict: "room_id,participant_token" },
      )
      .select("*")
      .single();

    if (joinRes.error) {
      if (joinRes.error.message.toLowerCase().includes("room is full")) {
        throw new Error("Room is full (max 5 participants).");
      }
      throw joinRes.error;
    }

    await supabase
      .from("chat_rooms")
      .update({ last_active_at: new Date().toISOString() })
      .eq("id", roomRes.data.id);

    setCurrentRoom(roomRes.data);
    setCurrentMember(joinRes.data);
    await loadRoomData(roomRes.data.id);
    bindRealtime(roomRes.data.id);
  };

  const handleCreateRoom = async () => {
    try {
      setIsBusy(true);
      const nickname = nameSchema.parse(displayName);

      let code = "";
      if (isCreatingRandom) {
        for (let i = 0; i < 5; i += 1) {
          const candidate = generateCode();
          const exists = await supabase.from("chat_rooms").select("id").eq("code", candidate).maybeSingle();
          if (!exists.data) {
            code = candidate;
            break;
          }
        }
        if (!code) throw new Error("Could not generate a room code. Please try again.");
      } else {
        code = roomCodeSchema.parse(customCode);
      }

      const createRes = await supabase
        .from("chat_rooms")
        .insert({
          code,
          created_by_name: nickname,
          max_participants: 5,
        })
        .select("*")
        .single();

      if (createRes.error) {
        if (createRes.error.message.toLowerCase().includes("duplicate")) {
          throw new Error("That room code is already in use.");
        }
        throw createRes.error;
      }

      toast.success(`Room ${code} created`);
      setRoomCode(code);
      await joinRoomByCode(code);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create room");
    } finally {
      setIsBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    try {
      setIsBusy(true);
      await joinRoomByCode(roomCode);
      toast.success("Joined room");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not join room");
    } finally {
      setIsBusy(false);
    }
  };

  const handleSend = async () => {
    if (!currentRoom || !currentMember) return;

    try {
      const content = messageSchema.parse(draft);
      const res = await supabase.from("chat_messages").insert({
        room_id: currentRoom.id,
        member_id: currentMember.id,
        sender_name: currentMember.nickname,
        content,
      });
      if (res.error) throw res.error;

      setDraft("");
      await setTyping(false);
      await supabase
        .from("chat_rooms")
        .update({ last_active_at: new Date().toISOString() })
        .eq("id", currentRoom.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send message");
    }
  };

  const toggleReaction = async (messageId: string, emoji: string) => {
    if (!currentRoom || !currentMember) return;

    const existing = reactions.find(
      (r) => r.message_id === messageId && r.member_id === currentMember.id && r.emoji === emoji,
    );

    if (existing) {
      await supabase.from("message_reactions").delete().eq("id", existing.id);
      return;
    }

    await supabase.from("message_reactions").insert({
      room_id: currentRoom.id,
      message_id: messageId,
      member_id: currentMember.id,
      emoji,
    });
  };

  const leaveRoom = async () => {
    if (!currentMember || !currentRoom) return;
    await supabase
      .from("room_members")
      .update({ is_online: false, last_seen_at: new Date().toISOString() })
      .eq("id", currentMember.id);
    await setTyping(false);

    channelRef.current?.unsubscribe();
    channelRef.current = null;

    setCurrentRoom(null);
    setCurrentMember(null);
    setMembers([]);
    setMessages([]);
    setReactions([]);
    setReads([]);
    setTypingStates([]);
  };

  useEffect(() => {
    if (!currentRoom || !currentMember || messages.length === 0) return;

    const known = new Set(reads.map((r) => `${r.message_id}:${r.member_id}`));
    const unread = messages
      .filter((m) => m.member_id !== currentMember.id)
      .filter((m) => !known.has(`${m.id}:${currentMember.id}`))
      .map((m) => ({
        room_id: currentRoom.id,
        message_id: m.id,
        member_id: currentMember.id,
        read_at: new Date().toISOString(),
      }));

    if (unread.length === 0) return;

    void supabase.from("message_reads").upsert(unread, { onConflict: "message_id,member_id" });
  }, [messages, currentRoom, currentMember, reads]);

  useEffect(() => {
    const onBeforeUnload = () => {
      if (!currentMember) return;
      void supabase
        .from("room_members")
        .update({ is_online: false, last_seen_at: new Date().toISOString() })
        .eq("id", currentMember.id);
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [currentMember]);

  useEffect(
    () => () => {
      channelRef.current?.unsubscribe();
      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current);
      }
    },
    [],
  );

  if (!inRoom) {
    return (
      <main className="min-h-screen bg-background text-foreground">
        <section className="container mx-auto flex min-h-screen max-w-xl items-center px-4 py-8">
          <Card className="w-full">
            <CardHeader>
              <div className="mb-3 flex items-center gap-2">
                <MessageCircleHeart className="h-5 w-5 text-primary" aria-hidden="true" />
                <Badge variant="secondary">Private room chat</Badge>
              </div>
              <CardTitle className="text-2xl">Secret Code Chat</CardTitle>
              <CardDescription>For couples and small groups (up to 5)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="name" className="text-sm font-medium">
                  Your name
                </label>
                <Input
                  id="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex"
                  maxLength={32}
                />
              </div>

              <Tabs value={tab} onValueChange={(value) => setTab(value as "join" | "create")}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="join">Join room</TabsTrigger>
                  <TabsTrigger value="create">Create room</TabsTrigger>
                </TabsList>

                <TabsContent value="join" className="mt-4 space-y-3">
                  <Input
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    placeholder="Enter room code"
                    maxLength={16}
                  />
                  <Button className="w-full" onClick={handleJoinRoom} disabled={isBusy}>
                    Join with code
                  </Button>
                </TabsContent>

                <TabsContent value="create" className="mt-4 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant={isCreatingRandom ? "default" : "secondary"}
                      onClick={() => setIsCreatingRandom(true)}
                      type="button"
                    >
                      Random code
                    </Button>
                    <Button
                      variant={isCreatingRandom ? "secondary" : "default"}
                      onClick={() => setIsCreatingRandom(false)}
                      type="button"
                    >
                      Custom code
                    </Button>
                  </div>

                  {!isCreatingRandom && (
                    <Input
                      value={customCode}
                      onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                      placeholder="Choose code (4-16 chars)"
                      maxLength={16}
                    />
                  )}

                  <Button className="w-full" onClick={handleCreateRoom} disabled={isBusy}>
                    Create private room
                  </Button>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="container mx-auto flex min-h-screen max-w-3xl flex-col gap-4 px-4 py-4 md:py-6">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold">Room {currentRoom.code}</h1>
            <p className="text-sm text-muted-foreground">Private chat for up to 5 people</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="gap-1">
              <Users className="h-3.5 w-3.5" /> {members.filter((m) => m.is_online).length}/5 online
            </Badge>
            <Button variant="outline" onClick={leaveRoom}>
              Leave
            </Button>
          </div>
        </header>

        <Card className="flex min-h-0 flex-1 flex-col">
          <CardContent className="flex min-h-0 flex-1 flex-col gap-3 p-3 md:p-4">
            <ScrollArea className="min-h-0 flex-1 rounded-md border">
              <div className="space-y-3 p-3">
                {messages.map((message) => {
                  const isMe = message.member_id === currentMember?.id;
                  const grouped = reactions.filter((r) => r.message_id === message.id);
                  const counts = grouped.reduce<Record<string, number>>((acc, reaction) => {
                    acc[reaction.emoji] = (acc[reaction.emoji] ?? 0) + 1;
                    return acc;
                  }, {});

                  return (
                    <article key={message.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[85%] space-y-1 ${isMe ? "items-end" : "items-start"}`}>
                        <div
                          className={`rounded-md px-3 py-2 ${
                            isMe ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
                          }`}
                        >
                          <p className="text-xs opacity-75">{message.sender_name}</p>
                          <p className="break-words">{message.content}</p>
                          <p className="mt-1 text-[11px] opacity-70">{formatTime(message.created_at)}</p>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {EMOJIS.map((emoji) => {
                            const active = grouped.some(
                              (r) => r.emoji === emoji && r.member_id === currentMember?.id,
                            );
                            return (
                              <button
                                key={`${message.id}-${emoji}`}
                                type="button"
                                onClick={() => void toggleReaction(message.id, emoji)}
                                className={`rounded-md border px-2 py-0.5 text-xs ${
                                  active ? "bg-accent text-accent-foreground" : "bg-background"
                                }`}
                                aria-label={`React with ${emoji}`}
                              >
                                {emoji} {counts[emoji] ? counts[emoji] : ""}
                              </button>
                            );
                          })}
                        </div>

                        {isMe && (
                          <p className="text-[11px] text-muted-foreground">
                            Seen by {Math.max((readCountByMessage.get(message.id) ?? 0) - 1, 0)}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </ScrollArea>

            <div className="h-5 text-xs text-muted-foreground" aria-live="polite">
              {typingNames.length > 0 ? `${typingNames.join(", ")} ${typingNames.length > 1 ? "are" : "is"} typing...` : ""}
            </div>

            <Separator />

            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
            >
              <Input
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  void setTyping(true);

                  if (typingTimeoutRef.current) {
                    window.clearTimeout(typingTimeoutRef.current);
                  }
                  typingTimeoutRef.current = window.setTimeout(() => {
                    void setTyping(false);
                  }, 1200);
                }}
                placeholder="Type a message"
                maxLength={1000}
                autoComplete="off"
              />
              <Button type="submit" size="icon" aria-label="Send message">
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>
    </main>
  );
};

export default Index;
