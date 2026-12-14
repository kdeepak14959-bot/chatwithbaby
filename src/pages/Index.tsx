import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ChangeEvent, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { getSavedAppearance, APPEARANCE_STORAGE_KEY, type Appearance } from "@/lib/appearance";
import {
  createPrivateNotification,
  getSavedNotificationPreference,
  NOTIFICATION_PREFERENCE_KEY,
} from "@/lib/push-notifications";
import { isValidWorkspacePin, WORKSPACE_PIN_KEY, WORKSPACE_PIN_LENGTH } from "@/lib/workspace-pin";
import { RoomGamesDialog } from "@/components/RoomGamesDialog";
import {
  isTicTacToeState,
  isTruthOrDareState,
  type GameType,
  type SharedGameState,
} from "@/lib/room-games";
import { toast } from "sonner";
import {
  Bold,
  Check,
  FileText,
  Gamepad2,
  Heading1,
  Highlighter,
  ImagePlus,
  Italic,
  LayoutGrid,
  ListFilter,
  List,
  ListTodo,
  LogOut,
  LockKeyhole,
  Mic,
  Moon,
  NotebookPen,
  NotebookText,
  Palette,
  Plus,
  Search,
  Send,
  Settings2,
  Square,
  Sun,
  Trash2,
  Users,
} from "lucide-react";

type ChatRoom = Tables<"chat_rooms">;
type RoomMember = Tables<"room_members">;
type ChatMessage = Tables<"chat_messages">;
type MessageRead = Tables<"message_reads">;
type TypingState = Tables<"typing_states">;

type ChatTheme = "classic" | "romantic" | "midnight" | "secret";
type BubbleStyle = "instagram" | "soft" | "compact";

type MediaMessageMetadata = {
  storage_path?: string;
  mime_type?: string;
  size_bytes?: number;
  duration_seconds?: number;
};

type ThemeOption = {
  id: ChatTheme;
  label: string;
};

type ThemeCustomization = {
  accentColor: string;
  bubbleStyle: BubbleStyle;
};

type ThemeCustomizationMap = Partial<Record<ChatTheme, ThemeCustomization>>;

type NoteItem = {
  id: string;
  title: string;
  body: string;
  meta: string;
  updatedAt?: string;
  tags: string[];
  pinned: boolean;
};

type NoteTemplate = {
  id: string;
  label: string;
  title: string;
  body: string;
};

const THEME_OPTIONS: ThemeOption[] = [
  { id: "classic", label: "Classic" },
  { id: "romantic", label: "Romantic" },
  { id: "midnight", label: "Midnight" },
  { id: "secret", label: "Secret" },
];

const THEME_DESCRIPTIONS: Record<ChatTheme, string> = {
  classic: "Balanced light",
  romantic: "Soft pink glow",
  midnight: "Deep dark mode",
  secret: "Stealth green",
};

const THEME_CUSTOMIZATION_KEY = "chat-theme-customizations-v1";

const DEFAULT_THEME_ACCENTS: Record<ChatTheme, string> = {
  classic: "#4f7dff",
  romantic: "#ff5f8f",
  midnight: "#7a5cff",
  secret: "#1fbf7c",
};

const BUBBLE_STYLE_OPTIONS: Array<{ id: BubbleStyle; label: string; description: string }> = [
  { id: "instagram", label: "Instagram", description: "Rounded with subtle tail" },
  { id: "soft", label: "Soft", description: "Extra rounded and cozy" },
  { id: "compact", label: "Compact", description: "Tighter and minimal" },
];

const nameSchema = z.string().trim().min(1).max(32);
const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{4,16}$/);
const messageSchema = z.string().trim().min(1).max(1000);

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_VOICE_SECONDS = 30;
const MAX_VOICE_BYTES = 2 * 1024 * 1024;
const LIVE_ACTIVE_WINDOW_MS = 90 * 1000;
const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 6;
const MAX_ROOM_CODE_RETRIES = 5;

const TOKEN_KEY = "private-chat-participant-token";
const NOTES_STORAGE_KEY = "private-notes-items-v1";

const getParticipantToken = () => {
  const existing = localStorage.getItem(TOKEN_KEY);
  if (existing) return existing;
  const token = crypto.randomUUID();
  localStorage.setItem(TOKEN_KEY, token);
  return token;
};

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const getUpdatedNoteMeta = (updatedAt = new Date().toISOString()) => {
  const stamp = new Date(updatedAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `Updated ${stamp}`;
};

const generateSecretRoomCode = () => {
  const chars = Array.from({ length: ROOM_CODE_LENGTH }, () =>
    ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)],
  );
  return chars.join("");
};

const normalizeTheme = (theme?: string | null): ChatTheme => {
  if (theme === "romantic" || theme === "midnight" || theme === "secret") return theme;
  return "classic";
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const hexToHslTriplet = (hexColor: string) => {
  const hex = hexColor.replace("#", "").trim();
  const normalized =
    hex.length === 3
      ? hex
          .split("")
          .map((char) => `${char}${char}`)
          .join("")
      : hex;

  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return "222 77% 56%";
  }

  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
  }
  h = Math.round(h * 60);
  if (h < 0) h += 360;

  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
};

const getAccentVariableOverrides = (accentColor: string) => {
  const hex = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(accentColor) ? accentColor : "#4f7dff";
  const triplet = hexToHslTriplet(hex);
  const [h, sRaw, lRaw] = triplet.split(" ");
  const s = Number.parseInt(sRaw, 10);
  const l = Number.parseInt(lRaw, 10);

  const accentMain = `${h} ${clamp(s, 48, 95)}% ${clamp(l, 34, 62)}%`;
  const accentSecondary = `${h} ${clamp(s + 6, 52, 98)}% ${clamp(l - 8, 24, 54)}%`;
  const accentHeaderStart = `${h} ${clamp(s + 4, 50, 98)}% ${clamp(l + 9, 34, 74)}%`;
  const accentHeaderEnd = `${h} ${clamp(s + 8, 54, 98)}% ${clamp(l - 2, 26, 58)}%`;

  return {
    "--chat-own-bubble": accentMain,
    "--chat-own-bubble-2": accentSecondary,
    "--chat-header-start": accentHeaderStart,
    "--chat-header-end": accentHeaderEnd,
  } as CSSProperties;
};

const NOTES_PREVIEW: NoteItem[] = [
  {
    id: "n1",
    title: "Morning Check-in",
    body: "Milk, smile tracker, nap window at 11:30, story time after lunch.",
    meta: "Pinned • Today",
    tags: ["Daily"],
    pinned: true,
  },
  {
    id: "n2",
    title: "Favorite Words",
    body: "Mumma, ball, moon, wow. Add voice clips for pronunciation moments.",
    meta: "Updated 1h ago",
    tags: ["Memory"],
    pinned: false,
  },
  {
    id: "n3",
    title: "Play Ideas",
    body: "Cloud blocks, color cards, bedtime puppet routine, clap-count game.",
    meta: "Shared list",
    tags: ["Ideas"],
    pinned: false,
  },
  {
    id: "n4",
    title: "Cute Moments",
    body: "Tiny laugh at bubbles and sleepy wink before nap. Save as memory.",
    meta: "Journal",
    tags: ["Journal"],
    pinned: false,
  },
];

const applyInlineFormat = (
  value: string,
  selectionStart: number,
  selectionEnd: number,
  wrapperLeft: string,
  wrapperRight: string,
) => {
  const before = value.slice(0, selectionStart);
  const selected = value.slice(selectionStart, selectionEnd) || "text";
  const after = value.slice(selectionEnd);
  const next = `${before}${wrapperLeft}${selected}${wrapperRight}${after}`;
  const start = selectionStart + wrapperLeft.length;
  const end = start + selected.length;
  return { next, start, end };
};

const applyLinePrefix = (value: string, selectionStart: number, prefix: string) => {
  const lineStart = value.lastIndexOf("\n", Math.max(0, selectionStart - 1)) + 1;
  const before = value.slice(0, lineStart);
  const line = value.slice(lineStart);
  const next = `${before}${prefix}${line}`;
  const cursor = selectionStart + prefix.length;
  return { next, start: cursor, end: cursor };
};

const renderRichText = (body: string): ReactNode => {
  const lines = body.split("\n");
  return lines.map((line, index) => {
    if (!line.trim()) {
      return <p key={`blank-${index}`} className="h-3" aria-hidden="true" />;
    }

    if (line.startsWith("# ")) {
      return (
        <h3 key={`h-${index}`} className="text-sm font-semibold text-foreground">
          {line.replace(/^#\s*/, "")}
        </h3>
      );
    }

    const checklist = line.match(/^- \[( |x)\] (.*)$/i);
    if (checklist) {
      return (
        <p key={`todo-${index}`} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded border border-border">
            {checklist[1].toLowerCase() === "x" ? "✓" : ""}
          </span>
          <span>{checklist[2]}</span>
        </p>
      );
    }

    const chunks = line
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/_(.*?)_/g, "<em>$1</em>")
      .replace(/==(.*?)==/g, '<mark class="rounded px-1 bg-accent text-accent-foreground">$1</mark>');

    return <p key={`p-${index}`} className="text-xs leading-relaxed text-muted-foreground" dangerouslySetInnerHTML={{ __html: chunks }} />;
  });
};

const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: "daily-log",
    label: "Daily Log",
    title: "Daily Log",
    body: "Mood:\nHighlights:\nWins:\nTomorrow focus:",
  },
  {
    id: "meeting-notes",
    label: "Meeting Notes",
    title: "Meeting Notes",
    body: "Date:\nAttendees:\nAgenda:\nKey decisions:\nAction items:",
  },
  {
    id: "idea-capture",
    label: "Idea Capture",
    title: "Idea",
    body: "Problem:\nIdea:\nWhy it matters:\nNext step:",
  },
  {
    id: "checklist",
    label: "Checklist",
    title: "Checklist",
    body: "- [ ]\n- [ ]\n- [ ]",
  },
];

const Index = () => {
  const [displayName, setDisplayName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [customRoomCode, setCustomRoomCode] = useState("");
  const [isUnlockOpen, setIsUnlockOpen] = useState(false);
  const [isWorkspacePinOpen, setIsWorkspacePinOpen] = useState(false);
  const [workspacePin, setWorkspacePin] = useState("");
  const [workspacePinConfirmation, setWorkspacePinConfirmation] = useState("");
  const [hasWorkspacePin, setHasWorkspacePin] = useState(() => {
    if (typeof window === "undefined") return false;
    return Boolean(localStorage.getItem(WORKSPACE_PIN_KEY));
  });
  const [notesSearch, setNotesSearch] = useState("");
  const [notes, setNotes] = useState<NoteItem[]>(() => {
    if (typeof window === "undefined") return NOTES_PREVIEW;
    try {
      const raw = localStorage.getItem(NOTES_STORAGE_KEY);
      if (!raw) return NOTES_PREVIEW;
      const parsed = JSON.parse(raw) as NoteItem[];
      if (!Array.isArray(parsed)) return NOTES_PREVIEW;
      return parsed
        .filter((item) => item && typeof item.id === "string")
        .map((item) => ({
          ...item,
          tags: Array.isArray(item.tags) && item.tags.length > 0 ? item.tags : ["General"],
          pinned: typeof item.pinned === "boolean" ? item.pinned : false,
        }));
    } catch {
      return NOTES_PREVIEW;
    }
  });
  const [isCreateNoteOpen, setIsCreateNoteOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState("blank");
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteBody, setNewNoteBody] = useState("");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [activeNoteTitle, setActiveNoteTitle] = useState("");
  const [activeNoteBody, setActiveNoteBody] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "pinned" | "recent">("all");
  const [activeTag, setActiveTag] = useState<string>("all");
  const [notesView, setNotesView] = useState<"grid" | "list">("grid");
  const [appearance, setAppearance] = useState<Appearance>(() => {
    if (typeof window === "undefined") return "light";
    return getSavedAppearance(localStorage.getItem(APPEARANCE_STORAGE_KEY));
  });
  const [draft, setDraft] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);

  const [currentRoom, setCurrentRoom] = useState<ChatRoom | null>(null);
  const [currentMember, setCurrentMember] = useState<RoomMember | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [isGamesOpen, setIsGamesOpen] = useState(false);
  const [gameRefreshSignal, setGameRefreshSignal] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reads, setReads] = useState<MessageRead[]>([]);
  const [typingStates, setTypingStates] = useState<TypingState[]>([]);

  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return Notification.permission;
  });
  const [isNotificationsEnabled, setIsNotificationsEnabled] = useState(() => {
    if (typeof window === "undefined") return false;
    return getSavedNotificationPreference(localStorage.getItem(NOTIFICATION_PREFERENCE_KEY));
  });
  const [localTheme, setLocalTheme] = useState<ChatTheme>("classic");
  const [themeCustomizations, setThemeCustomizations] = useState<ThemeCustomizationMap>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem(THEME_CUSTOMIZATION_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as ThemeCustomizationMap;
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  });
  const [isThemeEditorOpen, setIsThemeEditorOpen] = useState(false);
  const [editorAccentColor, setEditorAccentColor] = useState(DEFAULT_THEME_ACCENTS.classic);
  const [editorBubbleStyle, setEditorBubbleStyle] = useState<BubbleStyle>("instagram");
  const [isTypingIndicatorEnabled, setIsTypingIndicatorEnabled] = useState(true);
  const [isThemeSwitching, setIsThemeSwitching] = useState(false);
  const [isThemeUpdating, setIsThemeUpdating] = useState(false);
  const [isClearingChat, setIsClearingChat] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [isUploadingVoice, setIsUploadingVoice] = useState(false);
  const [mediaUrlMap, setMediaUrlMap] = useState<Record<string, string>>({});
  const [presenceNow, setPresenceNow] = useState(() => Date.now());

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const lastNotifiedMessageRef = useRef<string | null>(null);
  const messageInputRef = useRef<HTMLInputElement | null>(null);
  const noteEditorRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const messagesScrollAreaRef = useRef<HTMLDivElement | null>(null);
  const messageNodeRefs = useRef<Record<string, HTMLElement | null>>({});
  const readObserverRef = useRef<IntersectionObserver | null>(null);
  const pendingReadIdsRef = useRef<Set<string>>(new Set());
  const pendingMediaPathRef = useRef<Set<string>>(new Set());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceTimerRef = useRef<number | null>(null);
  const voiceDurationRef = useRef(0);

  const participantToken = useMemo(getParticipantToken, []);

  const inRoom = Boolean(currentRoom && currentMember);
  const activeTheme = localTheme;
  const activeThemeCustomization = themeCustomizations[activeTheme];
  const activeBubbleStyle = activeThemeCustomization?.bubbleStyle ?? "instagram";
  const activeThemeStyle = useMemo(() => {
    if (!activeThemeCustomization?.accentColor) return undefined;
    return getAccentVariableOverrides(activeThemeCustomization.accentColor);
  }, [activeThemeCustomization?.accentColor]);
  const isMemberLiveActive = (member: RoomMember) => {
    if (!member.is_online) return false;
    const lastSeenMs = new Date(member.last_seen_at).getTime();
    if (Number.isNaN(lastSeenMs)) return false;
    return presenceNow - lastSeenMs <= LIVE_ACTIVE_WINDOW_MS;
  };

  const onlineMembers = useMemo(() => members.filter((member) => isMemberLiveActive(member)), [members, presenceNow]);
  const onlineCount = onlineMembers.length;
  const offlineCount = Math.max(members.length - onlineCount, 0);
  const filteredNotes = useMemo(() => {
    const keyword = notesSearch.trim().toLowerCase();
    const withSearch = !keyword
      ? notes
      : notes.filter(
          (note) =>
            note.title.toLowerCase().includes(keyword) ||
            note.body.toLowerCase().includes(keyword) ||
            note.meta.toLowerCase().includes(keyword) ||
            note.tags.some((tag) => tag.toLowerCase().includes(keyword)),
        );

    const withFilter =
      activeFilter === "all"
        ? withSearch
        : activeFilter === "pinned"
          ? withSearch.filter((note) => note.pinned)
          : withSearch
              .slice()
              .sort((a, b) => new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime())
              .slice(0, 8);

    if (activeTag === "all") return withFilter;
    return withFilter.filter((note) => note.tags.includes(activeTag));
  }, [notes, notesSearch, activeFilter, activeTag]);

  const noteTags = useMemo(
    () => ["all", ...Array.from(new Set(notes.flatMap((note) => note.tags))).sort((a, b) => a.localeCompare(b))],
    [notes],
  );

  const activeNote = useMemo(() => notes.find((note) => note.id === activeNoteId) ?? null, [notes, activeNoteId]);

  useEffect(() => {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  }, [notes]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", appearance === "dark");
    localStorage.setItem(APPEARANCE_STORAGE_KEY, appearance);
  }, [appearance]);

  useEffect(() => {
    if (notes.length === 0) {
      setActiveNoteId(null);
      return;
    }

    if (!activeNoteId || !notes.some((note) => note.id === activeNoteId)) {
      setActiveNoteId(notes[0].id);
    }
  }, [notes, activeNoteId]);

  useEffect(() => {
    if (!activeNote) {
      setActiveNoteTitle("");
      setActiveNoteBody("");
      return;
    }
    setActiveNoteTitle(activeNote.title);
    setActiveNoteBody(activeNote.body);
  }, [activeNote]);

  useEffect(() => {
    setLocalTheme(normalizeTheme(currentRoom?.theme));
  }, [currentRoom?.theme]);

  useEffect(() => {
    const mediaPaths = messages
      .filter((message) => message.message_type === "image" || message.message_type === "voice_note")
      .map((message) => getMessageMetadata(message).storage_path)
      .filter((path): path is string => Boolean(path))
      .filter((path) => !mediaUrlMap[path] && !pendingMediaPathRef.current.has(path));

    if (mediaPaths.length === 0) return;

    void Promise.all(
      mediaPaths.map(async (path) => {
        pendingMediaPathRef.current.add(path);
        const { data } = await supabase.storage.from("chat-media").createSignedUrl(path, 60 * 60);
        pendingMediaPathRef.current.delete(path);
        return { path, url: data?.signedUrl };
      }),
    ).then((results) => {
      setMediaUrlMap((prev) => {
        const next = { ...prev };
        results.forEach(({ path, url }) => {
          if (url) next[path] = url;
        });
        return next;
      });
    });
  }, [messages, mediaUrlMap]);

  const keepLatestVisible = (behavior: ScrollBehavior = "auto") => {
    const viewport = messagesScrollAreaRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]",
    ) as HTMLDivElement | null;
    if (!viewport) return;
    viewport.scrollTo({ top: viewport.scrollHeight, behavior });
  };

  const getMessageMetadata = (message: ChatMessage): MediaMessageMetadata => {
    const meta = message.metadata;
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) return {};
    return meta as MediaMessageMetadata;
  };

  const createStoragePath = (roomId: string, messageId: string, extension: string) => {
    const safeExt = extension.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
    return `${roomId}/${messageId}/${crypto.randomUUID()}.${safeExt}`;
  };

  const sendImageMessage = async (file: File) => {
    if (!currentRoom || !currentMember) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be 3MB or smaller");
      return;
    }

    setIsUploadingImage(true);
    const messageId = crypto.randomUUID();
    const extension = file.name.split(".").pop() || "jpg";
    const storagePath = createStoragePath(currentRoom.id, messageId, extension);

    const uploadRes = await supabase.storage.from("chat-media").upload(storagePath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type,
    });

    if (uploadRes.error) {
      toast.error("Could not upload image");
      setIsUploadingImage(false);
      return;
    }

    const insertRes = await supabase.from("chat_messages").insert({
      id: messageId,
      room_id: currentRoom.id,
      member_id: currentMember.id,
      sender_name: currentMember.nickname,
      content: "📷 Image",
      message_type: "image",
      metadata: {
        storage_path: storagePath,
        mime_type: file.type,
        size_bytes: file.size,
      },
    });

    if (insertRes.error) {
      await supabase.storage.from("chat-media").remove([storagePath]);
      toast.error("Could not send image");
      setIsUploadingImage(false);
      return;
    }

    await supabase
      .from("chat_rooms")
      .update({ last_active_at: new Date().toISOString() })
      .eq("id", currentRoom.id);

    toast.success("Image sent");
    setIsUploadingImage(false);
  };

  const sendVoiceNote = async (voiceBlob: Blob, durationSeconds: number) => {
    if (!currentRoom || !currentMember) return;
    if (durationSeconds < 1) {
      toast.error("Voice note is too short");
      return;
    }
    if (durationSeconds > MAX_VOICE_SECONDS) {
      toast.error("Voice note can be up to 30 seconds");
      return;
    }
    if (voiceBlob.size > MAX_VOICE_BYTES) {
      toast.error("Voice note is too large");
      return;
    }

    setIsUploadingVoice(true);
    const messageId = crypto.randomUUID();
    const mimeType = voiceBlob.type || "audio/webm";
    const extension = mimeType.includes("ogg") ? "ogg" : "webm";
    const storagePath = createStoragePath(currentRoom.id, messageId, extension);

    const uploadRes = await supabase.storage.from("chat-media").upload(storagePath, voiceBlob, {
      cacheControl: "3600",
      upsert: false,
      contentType: mimeType,
    });

    if (uploadRes.error) {
      toast.error("Could not upload voice note");
      setIsUploadingVoice(false);
      return;
    }

    const insertRes = await supabase.from("chat_messages").insert({
      id: messageId,
      room_id: currentRoom.id,
      member_id: currentMember.id,
      sender_name: currentMember.nickname,
      content: "🎤 Voice note",
      message_type: "voice_note",
      metadata: {
        storage_path: storagePath,
        mime_type: mimeType,
        size_bytes: voiceBlob.size,
        duration_seconds: durationSeconds,
      },
    });

    if (insertRes.error) {
      await supabase.storage.from("chat-media").remove([storagePath]);
      toast.error("Could not send voice note");
      setIsUploadingVoice(false);
      return;
    }

    await supabase
      .from("chat_rooms")
      .update({ last_active_at: new Date().toISOString() })
      .eq("id", currentRoom.id);

    toast.success("Voice note sent");
    setIsUploadingVoice(false);
  };

  const markMessagesAsSeen = async (messageIds: string[]) => {
    if (!currentRoom || !currentMember || messageIds.length === 0) return;

    const existingReadKeys = new Set(reads.map((read) => `${read.message_id}:${read.member_id}`));
    const incomingIds = new Set(messageIds);
    const unseenPayload = messages
      .filter((message) => incomingIds.has(message.id))
      .filter((message) => message.member_id !== currentMember.id)
      .filter((message) => !existingReadKeys.has(`${message.id}:${currentMember.id}`))
      .filter((message) => !pendingReadIdsRef.current.has(message.id))
      .map((message) => ({
        room_id: currentRoom.id,
        message_id: message.id,
        member_id: currentMember.id,
        read_at: new Date().toISOString(),
      }));

    if (unseenPayload.length === 0) return;

    unseenPayload.forEach((read) => pendingReadIdsRef.current.add(read.message_id));

    const { data, error } = await supabase
      .from("message_reads")
      .upsert(unseenPayload, { onConflict: "message_id,member_id" })
      .select("*");

    unseenPayload.forEach((read) => pendingReadIdsRef.current.delete(read.message_id));

    if (error || !data) return;

    setReads((prev) => {
      const known = new Set(prev.map((read) => `${read.message_id}:${read.member_id}`));
      const incoming = data.filter((read) => !known.has(`${read.message_id}:${read.member_id}`));
      return incoming.length > 0 ? [...prev, ...incoming] : prev;
    });
  };

  useEffect(() => {
    setIsThemeSwitching(true);
    const timeout = window.setTimeout(() => setIsThemeSwitching(false), 320);
    return () => window.clearTimeout(timeout);
  }, [activeTheme]);

  const typingNames = useMemo(() => {
    if (!currentMember) return [];
    const memberById = new Map(members.map((m) => [m.id, m.nickname]));
    const now = Date.now();
    return typingStates
      .filter(
        (t) =>
          t.is_typing &&
          t.member_id !== currentMember.id &&
          now - new Date(t.updated_at).getTime() < 3500,
      )
      .map((t) => memberById.get(t.member_id))
      .filter((name): name is string => Boolean(name));
  }, [typingStates, currentMember, members]);

  const seenByMessage = useMemo(() => {
    const memberById = new Map(members.map((m) => [m.id, m.nickname]));
    const namesByMessage = new Map<string, string[]>();

    for (const read of reads) {
      const name = memberById.get(read.member_id);
      if (!name) continue;
      const existing = namesByMessage.get(read.message_id) ?? [];
      if (!existing.includes(name)) namesByMessage.set(read.message_id, [...existing, name]);
    }

    return namesByMessage;
  }, [reads, members]);

  const updateNotificationPreference = async (enabled: boolean) => {
    if (!enabled) {
      localStorage.setItem(NOTIFICATION_PREFERENCE_KEY, "disabled");
      setIsNotificationsEnabled(false);
      return;
    }

    if (!("Notification" in window)) {
      toast.error("This browser does not support notifications.");
      return;
    }

    if (window.top !== window.self) {
      toast.error("Open Note Karo in its own tab to enable browser alerts.");
      return;
    }

    let permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }
    setNotificationPermission(permission);

    if (permission === "granted") {
      localStorage.setItem(NOTIFICATION_PREFERENCE_KEY, "enabled");
      setIsNotificationsEnabled(true);
      toast.success("Private browser alerts enabled");
    } else if (permission === "denied") {
      toast.error("Notifications blocked. You can enable them from browser settings.");
    }
  };

  const loadRoomGame = useCallback(async (gameType: GameType) => {
    const roomId = currentRoom?.id;
    if (!roomId) throw new Error("Join a room before opening games.");

    const { data, error } = await supabase.rpc("get_room_game", {
      _room_id: roomId,
      _game_type: gameType,
      _participant_token: participantToken,
    });
    if (error) throw new Error(error.message);
    const row = data?.[0];
    if (!row) return null;

    const isValid = gameType === "tic-tac-toe" ? isTicTacToeState(row.state) : isTruthOrDareState(row.state);
    if (!isValid) throw new Error("The saved game could not be opened. Start a new game to continue.");
    return { state: row.state as unknown as SharedGameState, version: row.version };
  }, [currentRoom?.id, participantToken]);

  const saveRoomGame = useCallback(async (gameType: GameType, state: SharedGameState, expectedVersion: number) => {
    const roomId = currentRoom?.id;
    if (!roomId) throw new Error("Join a room before playing.");

    const { data, error } = await supabase.rpc("save_room_game", {
      _room_id: roomId,
      _game_type: gameType,
      _participant_token: participantToken,
      _state: state as unknown as Json,
      _expected_version: expectedVersion,
    });
    if (error) throw new Error(error.message);
    if (!data) throw new Error("The game did not save. Please try again.");

    const savedState = data.state;
    const isValid = gameType === "tic-tac-toe" ? isTicTacToeState(savedState) : isTruthOrDareState(savedState);
    if (!isValid) throw new Error("The saved game could not be opened.");

    if (channelRef.current) {
      void channelRef.current.send({ type: "broadcast", event: "room-game-updated", payload: {} });
    }
    return { state: savedState as unknown as SharedGameState, version: data.version };
  }, [currentRoom?.id, participantToken]);

  const bindRealtime = (roomId: string) => {
    channelRef.current?.unsubscribe();

    const channel = supabase
      .channel(`room-${roomId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "chat_rooms", filter: `id=eq.${roomId}` },
        (payload) => {
          const incoming = payload.new as ChatRoom;
          setCurrentRoom(incoming);
        },
      )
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
          if (payload.eventType === "DELETE") {
            const removed = payload.old as ChatMessage;
            setMessages((prev) => prev.filter((m) => m.id !== removed.id));
            setReads((prev) => prev.filter((read) => read.message_id !== removed.id));
            return;
          }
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
      .on("broadcast", { event: "room-game-updated" }, () => {
        setGameRefreshSignal((version) => version + 1);
      })
      .subscribe();

    channelRef.current = channel;
  };

  const loadRoomData = async (roomId: string) => {
    const [membersRes, messagesRes, readsRes, typingRes] = await Promise.all([
      supabase.from("room_members").select("*").eq("room_id", roomId).order("joined_at", { ascending: true }),
      supabase.from("chat_messages").select("*").eq("room_id", roomId).order("created_at", { ascending: false }).limit(100),
      supabase.from("message_reads").select("*").eq("room_id", roomId),
      supabase.from("typing_states").select("*").eq("room_id", roomId),
    ]);

    if (membersRes.error || messagesRes.error || readsRes.error || typingRes.error) {
      throw new Error("Failed to load room data");
    }

    setMembers(membersRes.data ?? []);
    setMessages((messagesRes.data ?? []).reverse());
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

  const updateRoomTheme = async (theme: ChatTheme) => {
    if (!currentRoom) return;
    if (activeTheme === theme) return;

    const previousTheme = activeTheme;
    setLocalTheme(theme);
    setCurrentRoom((prev) => (prev ? { ...prev, theme } : prev));
    setIsThemeUpdating(true);

    const { error } = await supabase
      .from("chat_rooms")
      .update({ theme, last_active_at: new Date().toISOString() })
      .eq("id", currentRoom.id);

    if (error) {
      setLocalTheme(previousTheme);
      setCurrentRoom((prev) => (prev ? { ...prev, theme: previousTheme } : prev));
      toast.error("Could not update theme");
      setIsThemeUpdating(false);
      return;
    }

    setIsThemeUpdating(false);
  };

  const saveThemeCustomization = () => {
    if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(editorAccentColor)) {
      toast.error("Please choose a valid accent color");
      return;
    }

    setThemeCustomizations((prev) => {
      const next = {
        ...prev,
        [activeTheme]: {
          accentColor: editorAccentColor,
          bubbleStyle: editorBubbleStyle,
        },
      };
      localStorage.setItem(THEME_CUSTOMIZATION_KEY, JSON.stringify(next));
      return next;
    });

    setIsThemeEditorOpen(false);
    toast.success(`${THEME_OPTIONS.find((theme) => theme.id === activeTheme)?.label ?? "Theme"} saved`);
  };

  const openThemeEditor = () => {
    const existing = themeCustomizations[activeTheme];
    setEditorAccentColor(existing?.accentColor ?? DEFAULT_THEME_ACCENTS[activeTheme]);
    setEditorBubbleStyle(existing?.bubbleStyle ?? "instagram");
    setIsThemeEditorOpen(true);
  };

  const openWorkspaceAccess = () => {
    setWorkspacePin("");
    setWorkspacePinConfirmation("");
    setIsWorkspacePinOpen(true);
  };

  const handleWorkspacePin = () => {
    if (!hasWorkspacePin) {
      if (!isValidWorkspacePin(workspacePin)) {
        toast.error("Choose a 4-digit PIN");
        return;
      }
      if (workspacePin !== workspacePinConfirmation) {
        toast.error("PINs do not match");
        return;
      }
      localStorage.setItem(WORKSPACE_PIN_KEY, workspacePin);
      setHasWorkspacePin(true);
      setIsWorkspacePinOpen(false);
      setIsUnlockOpen(true);
      toast.success("Workspace PIN created");
      return;
    }

    if (workspacePin !== localStorage.getItem(WORKSPACE_PIN_KEY)) {
      toast.error("Incorrect PIN");
      setWorkspacePin("");
      return;
    }

    setIsWorkspacePinOpen(false);
    setIsUnlockOpen(true);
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

  const handleJoinRoom = async () => {
    try {
      setIsBusy(true);
      await joinRoomByCode(roomCode);
      setIsUnlockOpen(false);
      toast.success("Joined room");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not join room");
    } finally {
      setIsBusy(false);
    }
  };

  const createRoomByCode = async (codeInput: string) => {
    const code = roomCodeSchema.parse(codeInput);
    const nickname = nameSchema.parse(displayName);

    const { error } = await supabase.from("chat_rooms").insert({
      code,
      created_by_name: nickname,
      max_participants: 5,
      theme: localTheme,
    });

    if (error) throw error;
    return code;
  };

  const createRoomWithSecretCode = async () => {
    for (let attempt = 0; attempt < MAX_ROOM_CODE_RETRIES; attempt += 1) {
      const generatedCode = generateSecretRoomCode();
      try {
        await createRoomByCode(generatedCode);
        await joinRoomByCode(generatedCode);
        return generatedCode;
      } catch (error) {
        const isDuplicateCode =
          (error as { code?: string; message?: string })?.code === "23505" ||
          (error as { message?: string })?.message?.toLowerCase().includes("chat_rooms_code_key") ||
          false;

        if (!isDuplicateCode) {
          throw error;
        }
      }
    }

    throw new Error("Couldn't generate a unique room code. Please try again.");
  };

  const handleCreatePrivateRoom = async () => {
    try {
      setIsCreatingRoom(true);
      const createdCode = await createRoomWithSecretCode();
      setRoomCode(createdCode);
      setIsUnlockOpen(false);
      toast.success(`Private room created · code ${createdCode}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create private room");
    } finally {
      setIsCreatingRoom(false);
    }
  };

  const handleCreateRoomWithCustomCode = async () => {
    try {
      setIsCreatingRoom(true);
      const requestedCode = roomCodeSchema.parse(customRoomCode);
      await createRoomByCode(requestedCode);
      await joinRoomByCode(requestedCode);
      setRoomCode(requestedCode);
      setCustomRoomCode("");
      setIsUnlockOpen(false);
      toast.success(`Private room created · code ${requestedCode}`);
    } catch (error) {
      const isDuplicateCode =
        (error as { code?: string; message?: string })?.code === "23505" ||
        (error as { message?: string })?.message?.toLowerCase().includes("chat_rooms_code_key") ||
        false;

      if (isDuplicateCode) {
        toast.error("This room code is already taken. Try another code.");
      } else {
        toast.error(error instanceof Error ? error.message : "Could not create private room");
      }
    } finally {
      setIsCreatingRoom(false);
    }
  };

  const handleCreateNote = () => {
    const title = newNoteTitle.trim();
    const body = newNoteBody.trim();

    if (!title && !body) {
      toast.error("Add a title or note content first");
      return;
    }

    const note: NoteItem = {
      id: crypto.randomUUID(),
      title: title || "Untitled note",
      body: body || "No details added yet.",
      updatedAt: new Date().toISOString(),
      meta: getUpdatedNoteMeta(),
      tags: selectedTemplateId === "meeting-notes" ? ["Meetings"] : selectedTemplateId === "checklist" ? ["Tasks"] : ["General"],
      pinned: false,
    };

    setNotes((prev) => [note, ...prev]);
    setActiveNoteId(note.id);
    setSelectedTemplateId("blank");
    setNewNoteTitle("");
    setNewNoteBody("");
    setIsCreateNoteOpen(false);
    toast.success("Note created");
  };

  const handleApplyTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    if (templateId === "blank") {
      setNewNoteTitle("");
      setNewNoteBody("");
      return;
    }

    const template = NOTE_TEMPLATES.find((item) => item.id === templateId);
    if (!template) return;
    setNewNoteTitle(template.title);
    setNewNoteBody(template.body);
  };

  const handleOpenNote = (noteId: string) => {
    setActiveNoteId(noteId);
    setIsCreateNoteOpen(false);
  };

  const handleSaveActiveNote = () => {
    if (!activeNote) return;

    const nextTitle = activeNoteTitle.trim() || "Untitled note";
    const nextBody = activeNoteBody.trim() || "No details added yet.";
    const updatedAt = new Date().toISOString();

    setNotes((prev) =>
      prev.map((note) =>
        note.id === activeNote.id
          ? {
              ...note,
              title: nextTitle,
              body: nextBody,
              updatedAt,
              meta: note.pinned ? `Pinned • ${getUpdatedNoteMeta(updatedAt).replace("Updated ", "")}` : getUpdatedNoteMeta(updatedAt),
            }
          : note,
      ),
    );
    toast.success("Note updated");
  };

  const handleDeleteNote = (noteId: string) => {
    const noteToDelete = notes.find((note) => note.id === noteId);
    setNotes((prev) => prev.filter((note) => note.id !== noteId));
    if (activeNoteId === noteId) {
      const fallback = notes.find((note) => note.id !== noteId)?.id ?? null;
      setActiveNoteId(fallback);
    }
    toast.success(noteToDelete ? `Deleted \"${noteToDelete.title}\"` : "Note deleted");
  };

  const handleTogglePin = (noteId: string) => {
    setNotes((prev) =>
      prev.map((note) =>
        note.id === noteId
          ? {
              ...note,
              pinned: !note.pinned,
              meta: !note.pinned ? "Pinned • " + getUpdatedNoteMeta(note.updatedAt).replace("Updated ", "") : getUpdatedNoteMeta(note.updatedAt),
            }
          : note,
      ),
    );
  };

  const applyFormatToActiveNote = (action: "bold" | "italic" | "highlight" | "heading" | "todo") => {
    const editor = noteEditorRef.current;
    if (!editor) return;

    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const value = activeNoteBody;
    const update =
      action === "bold"
        ? applyInlineFormat(value, start, end, "**", "**")
        : action === "italic"
          ? applyInlineFormat(value, start, end, "_", "_")
          : action === "highlight"
            ? applyInlineFormat(value, start, end, "==", "==")
            : action === "heading"
              ? applyLinePrefix(value, start, "# ")
              : applyLinePrefix(value, start, "- [ ] ");

    setActiveNoteBody(update.next);
    window.requestAnimationFrame(() => {
      editor.focus();
      editor.setSelectionRange(update.start, update.end);
    });
  };

  const handleSend = async () => {
    if (!currentRoom || !currentMember) return;

    try {
      const content = messageSchema.parse(draft);
      const res = await supabase
        .from("chat_messages")
        .insert({
          room_id: currentRoom.id,
          member_id: currentMember.id,
          sender_name: currentMember.nickname,
          content,
          message_type: "text",
        })
        .select("*")
        .single();
      if (res.error) throw res.error;

      if (res.data) {
        setMessages((prev) => {
          if (prev.some((message) => message.id === res.data.id)) return prev;
          return [...prev, res.data].slice(-100);
        });
      }

      setDraft("");
      await setTyping(false);
      await supabase
        .from("chat_rooms")
        .update({ last_active_at: new Date().toISOString() })
        .eq("id", currentRoom.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send message");
    } finally {
      window.requestAnimationFrame(() => {
        messageInputRef.current?.focus();
      });
    }
  };

  const handlePickImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await sendImageMessage(file);
    event.target.value = "";
  };

  const startVoiceRecording = async () => {
    if (isRecordingVoice || isUploadingVoice) return;
    if (!("MediaRecorder" in window)) {
      toast.error("Voice notes are not supported on this browser");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      voiceStreamRef.current = stream;
      voiceChunksRef.current = [];
      voiceDurationRef.current = 0;
      setVoiceDuration(0);
      setIsRecordingVoice(true);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          voiceChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(voiceChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const duration = Math.min(voiceDurationRef.current, MAX_VOICE_SECONDS);
        setIsRecordingVoice(false);
        setVoiceDuration(0);
        voiceDurationRef.current = 0;

        if (voiceTimerRef.current) {
          window.clearInterval(voiceTimerRef.current);
          voiceTimerRef.current = null;
        }

        voiceStreamRef.current?.getTracks().forEach((track) => track.stop());
        voiceStreamRef.current = null;
        recorderRef.current = null;

        if (blob.size > 0 && duration > 0) {
          void sendVoiceNote(blob, duration);
        }
      };

      recorder.start();

      voiceTimerRef.current = window.setInterval(() => {
        setVoiceDuration((prev) => {
          const next = prev + 1;
          voiceDurationRef.current = next;
          if (next >= MAX_VOICE_SECONDS) {
            recorder.stop();
          }
          return Math.min(next, MAX_VOICE_SECONDS);
        });
      }, 1000);
    } catch {
      toast.error("Microphone access is required for voice notes");
      setIsRecordingVoice(false);
    }
  };

  const stopVoiceRecording = () => {
    if (!isRecordingVoice) return;
    recorderRef.current?.stop();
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
    readObserverRef.current?.disconnect();
    pendingReadIdsRef.current.clear();

    setCurrentRoom(null);
    setCurrentMember(null);
    setMembers([]);
    setMessages([]);
    setReads([]);
    setTypingStates([]);
    setDraft("");
    setRoomCode("");
    setCustomRoomCode("");
    setIsUnlockOpen(true);
    lastNotifiedMessageRef.current = null;
  };

  const clearChat = async () => {
    if (!currentRoom) return;
    setIsClearingChat(true);

    const { error } = await supabase.from("chat_messages").delete().eq("room_id", currentRoom.id);

    if (error) {
      toast.error("Could not clear chat");
      setIsClearingChat(false);
      return;
    }

    setMessages([]);
    setReads([]);
    messageNodeRefs.current = {};
    pendingReadIdsRef.current.clear();
    toast.success("Chat cleared");
    setIsClearingChat(false);
  };

  useEffect(() => {
    const activeIds = new Set(messages.map((message) => message.id));
    Object.keys(messageNodeRefs.current).forEach((messageId) => {
      if (!activeIds.has(messageId)) {
        delete messageNodeRefs.current[messageId];
      }
    });
  }, [messages]);

  useEffect(() => {
    if (!inRoom) return;

    const viewport = messagesScrollAreaRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]",
    ) as HTMLElement | null;

    if (!viewport) return;

    readObserverRef.current?.disconnect();

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleIds = entries
          .filter((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.65)
          .map((entry) => (entry.target as HTMLElement).dataset.messageId)
          .filter((messageId): messageId is string => Boolean(messageId));

        if (visibleIds.length > 0) {
          void markMessagesAsSeen(visibleIds);
        }
      },
      {
        root: viewport,
        threshold: [0.65],
      },
    );

    readObserverRef.current = observer;

    Object.values(messageNodeRefs.current).forEach((node) => {
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [inRoom, messages, currentMember, currentRoom, reads]);

  useEffect(() => {
    if (!currentRoom || !currentMember) return;
    if (!isNotificationsEnabled) return;
    if (notificationPermission !== "granted") return;
    if (!messages.length) return;

    const latest = messages[messages.length - 1];
    if (!latest || latest.member_id === currentMember.id) return;
    if (lastNotifiedMessageRef.current === latest.id) return;

    const isBackground = document.visibilityState !== "visible" || !document.hasFocus();
    if (!isBackground) return;

    const notificationDetails = createPrivateNotification();
    const { title, ...options } = notificationDetails;
    const notification = new Notification(title, options);
    notification.onclick = () => {
      window.focus();
      notification.close();
    };

    lastNotifiedMessageRef.current = latest.id;
  }, [messages, currentRoom, currentMember, notificationPermission, isNotificationsEnabled]);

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

  useEffect(() => {
    if (!currentMember) return;

    const syncPresence = async (online: boolean) => {
      await supabase
        .from("room_members")
        .update({ is_online: online, last_seen_at: new Date().toISOString() })
        .eq("id", currentMember.id);
    };

    const handleVisibility = () => {
      void syncPresence(document.visibilityState === "visible");
    };

    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void syncPresence(true);
      }
      setPresenceNow(Date.now());
    }, 15000);

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.clearInterval(heartbeat);
    };
  }, [currentMember]);

  useEffect(
    () => () => {
      channelRef.current?.unsubscribe();
      readObserverRef.current?.disconnect();
      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current);
      }
      if (voiceTimerRef.current) {
        window.clearInterval(voiceTimerRef.current);
      }
      recorderRef.current?.stop();
      voiceStreamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  useEffect(() => {
    if (!inRoom) return;
    window.requestAnimationFrame(() => keepLatestVisible("auto"));
  }, [inRoom, messages.length]);

  useEffect(() => {
    if (!inRoom || document.activeElement !== messageInputRef.current) return;
    window.requestAnimationFrame(() => keepLatestVisible("auto"));
  }, [draft, inRoom]);

  useEffect(() => {
    if (!inRoom || !window.visualViewport) return;

    const handleViewportShift = () => {
      if (document.activeElement !== messageInputRef.current) return;
      window.requestAnimationFrame(() => keepLatestVisible("auto"));
    };

    window.visualViewport.addEventListener("resize", handleViewportShift);
    window.visualViewport.addEventListener("scroll", handleViewportShift);

    return () => {
      window.visualViewport?.removeEventListener("resize", handleViewportShift);
      window.visualViewport?.removeEventListener("scroll", handleViewportShift);
    };
  }, [inRoom]);

  if (!inRoom) {
    return (
      <main className="notes-shell chat-shell min-h-screen bg-background text-foreground">
        <section className="container mx-auto flex min-h-screen max-w-7xl flex-col gap-3 px-3 pb-4 pt-0 md:px-5 md:pb-6 md:pt-0">
          <header className="notes-appbar sticky top-0 z-[1000] rounded-b-[20px] border border-border/80 px-3 py-2.5 md:px-5 md:py-3.5">
            <div className="flex min-w-0 items-center gap-2.5 md:gap-3.5">
              <span className="notes-brand inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl md:h-10 md:w-10" aria-hidden="true">
                <NotebookText className="h-4.5 w-4.5 md:h-5 md:w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="truncate font-heading text-base font-bold leading-tight text-foreground sm:text-lg md:text-xl">Note Karo</h1>
                <p className="hidden truncate text-xs text-muted-foreground sm:block md:text-sm">Professional notes workspace with private room access</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  onClick={() => setAppearance((current) => (current === "dark" ? "light" : "dark"))}
                  className="notes-appearance-toggle chat-action-btn h-9 w-9 rounded-full"
                  aria-label={appearance === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                  aria-pressed={appearance === "dark"}
                >
                  {appearance === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="chat-action-btn hidden rounded-full px-3 sm:inline-flex"
                  onClick={() => setIsCreateNoteOpen((prev) => !prev)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Note
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={openWorkspaceAccess}
                  className="notes-lock-btn chat-action-btn rounded-full px-2.5 sm:px-3"
                  aria-label="Open Work Space"
                >
                  <LockKeyhole className="h-4 w-4" />
                  <span className="hidden sm:inline">Work Space</span>
                </Button>
              </div>
            </div>
          </header>

          <Button
            type="button"
            size="icon"
            onClick={() => setIsCreateNoteOpen((prev) => !prev)}
            className="notes-floating-new fixed bottom-5 right-4 z-[1001] rounded-full sm:hidden"
            aria-label="Create new note"
          >
            <Plus className="h-5 w-5" />
          </Button>

          <div className="notes-workspace grid min-h-0 flex-1 gap-3">
            <aside className="notes-sidebar-card rounded-[18px] border border-border/80 p-3 md:p-3.5">
              <div className="space-y-3">
                <Card className="notes-profile-card border-border/70 shadow-none">
                  <CardHeader className="space-y-1 pb-2">
                    <p className="text-sm font-semibold text-foreground">Workspace profile</p>
                    <CardDescription className="text-xs">Display name for private spaces</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <Input
                      className="h-10 rounded-xl"
                      id="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your nickname"
                      maxLength={32}
                    />
                  </CardContent>
                </Card>

                <div className="notes-panel rounded-2xl border border-border/70 p-2.5">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Filters</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={activeFilter === "all" ? "default" : "secondary"}
                      className="h-7 rounded-full px-2.5 text-[11px]"
                      onClick={() => setActiveFilter("all")}
                    >
                      All
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={activeFilter === "pinned" ? "default" : "secondary"}
                      className="h-7 rounded-full px-2.5 text-[11px]"
                      onClick={() => setActiveFilter("pinned")}
                    >
                      Pinned
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={activeFilter === "recent" ? "default" : "secondary"}
                      className="h-7 rounded-full px-2.5 text-[11px]"
                      onClick={() => setActiveFilter("recent")}
                    >
                      Recent
                    </Button>
                  </div>
                  <div className="mt-2 inline-flex w-full items-center gap-1.5 rounded-lg border border-border/70 bg-card/80 px-2 py-1.5">
                    <ListFilter className="h-3.5 w-3.5 text-muted-foreground" />
                    <select
                      value={activeTag}
                      onChange={(event) => setActiveTag(event.target.value)}
                      className="h-6 w-full rounded-md border-0 bg-transparent pr-1 text-[11px] text-foreground"
                      aria-label="Filter by tag"
                    >
                      {noteTags.map((tag) => (
                        <option key={tag} value={tag}>
                          {tag === "all" ? "All tags" : tag}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <Card className="notes-panel border-border/70 shadow-none">
                  <CardHeader className="space-y-1 pb-2">
                    <p className="font-heading text-sm font-semibold text-foreground">Quick switch</p>
                    <CardDescription className="text-xs">Jump to any note instantly</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <ScrollArea className="h-44 pr-2">
                      <div className="space-y-1.5">
                        {filteredNotes.map((note) => (
                          <button
                            key={note.id}
                            type="button"
                            onClick={() => handleOpenNote(note.id)}
                            className={`w-full rounded-lg border px-2.5 py-2 text-left transition ${
                              activeNoteId === note.id
                                ? "border-primary/60 bg-primary/10 text-foreground"
                                : "border-border/60 bg-card/70 text-muted-foreground hover:border-border hover:text-foreground"
                            }`}
                          >
                            <p className="truncate text-xs font-semibold">{note.title}</p>
                            <p className="mt-0.5 truncate text-[11px]">{note.meta}</p>
                          </button>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </div>
            </aside>

            <section className="notes-board rounded-[18px] border border-border/80 p-3 md:p-4" aria-label="Notes list">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-border/70 bg-card/85 px-3 py-2">
                  <Search className="h-4 w-4 text-muted-foreground" />
                  <Input
                    value={notesSearch}
                    onChange={(event) => setNotesSearch(event.target.value)}
                    className="h-auto border-0 bg-transparent px-0 py-0 text-sm focus-visible:ring-0"
                    placeholder="Search notes"
                    aria-label="Search notes"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant="secondary" className="hidden rounded-full px-2.5 py-1 text-[11px] sm:inline-flex">
                    {filteredNotes.length} notes
                  </Badge>
                  <div className="notes-view-toggle inline-flex items-center rounded-lg border border-border/70 p-0.5" aria-label="Notes view">
                    <Button
                      type="button"
                      variant={notesView === "grid" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-7 w-7 rounded-md"
                      onClick={() => setNotesView("grid")}
                      aria-label="Grid view"
                      aria-pressed={notesView === "grid"}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant={notesView === "list" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-7 w-7 rounded-md"
                      onClick={() => setNotesView("list")}
                      aria-label="List view"
                      aria-pressed={notesView === "list"}
                    >
                      <List className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>

              {isCreateNoteOpen && (
                <div className="notes-panel mb-3 space-y-2 rounded-xl border border-border/70 p-3 md:mb-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Template</p>
                    <select
                      value={selectedTemplateId}
                      onChange={(event) => handleApplyTemplate(event.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                      aria-label="Note template"
                    >
                      <option value="blank">Blank note</option>
                      {NOTE_TEMPLATES.map((template) => (
                        <option key={template.id} value={template.id}>
                          {template.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    className="h-9 rounded-lg"
                    placeholder="Note title"
                    value={newNoteTitle}
                    onChange={(event) => setNewNoteTitle(event.target.value)}
                    maxLength={80}
                  />
                  <Textarea
                    className="min-h-24 rounded-lg"
                    placeholder="Write your note"
                    value={newNoteBody}
                    onChange={(event) => setNewNoteBody(event.target.value)}
                    maxLength={500}
                  />
                  <div className="flex justify-end">
                    <Button type="button" size="sm" className="rounded-lg" onClick={handleCreateNote}>
                      Save note
                    </Button>
                  </div>
                </div>
              )}

              <ScrollArea className="notes-list-scroll h-[54vh] pr-1 md:h-[calc(100vh-12rem)]">
                <div className={`notes-grid notes-grid-${notesView} pr-1`}>
                  {filteredNotes.length > 0 ? (
                    filteredNotes.map((note) => (
                      <article
                        key={note.id}
                        className="notes-note-card rounded-xl border border-border/70 p-3"
                        data-active={activeNoteId === note.id ? "true" : "false"}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="mb-1 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <FileText className="h-3.5 w-3.5" />
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 rounded-md px-2 text-[11px]"
                            onClick={() => handleTogglePin(note.id)}
                          >
                            {note.pinned ? "Pinned" : "Pin"}
                          </Button>
                        </div>
                        <h2 className="font-heading text-sm font-semibold text-foreground">{note.title}</h2>
                        <div className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{renderRichText(note.body)}</div>
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          {note.tags.map((tag) => (
                            <Badge key={`${note.id}-${tag}`} variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <p className="text-[11px] font-medium text-muted-foreground">{note.meta}</p>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant={activeNoteId === note.id ? "default" : "secondary"}
                              className="h-7 rounded-md px-2 text-[11px]"
                              onClick={() => handleOpenNote(note.id)}
                            >
                              {activeNoteId === note.id ? "Opened" : "Open"}
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button type="button" size="sm" variant="ghost" className="h-7 rounded-md px-2 text-[11px] text-destructive">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete this note?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This action removes the note from your workspace and cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDeleteNote(note.id)}>Delete note</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </div>
                      </article>
                    ))
                  ) : (
                    <div className="rounded-xl border border-dashed border-border/70 bg-card/70 p-5 text-center text-sm text-muted-foreground">
                      No matching notes found.
                    </div>
                  )}
                </div>
              </ScrollArea>
            </section>

            <aside className="space-y-3">
              <section className="notes-editor-panel rounded-[18px] border border-border/80 p-3 md:p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <NotebookPen className="h-4 w-4" />
                    </span>
                    <p className="font-heading text-sm font-semibold text-foreground">Rich editor</p>
                  </div>
                  {activeNote && (
                    <Button type="button" size="sm" variant="secondary" className="rounded-lg" onClick={() => handleTogglePin(activeNote.id)}>
                      {activeNote.pinned ? "Unpin" : "Pin"}
                    </Button>
                  )}
                </div>

                {activeNote ? (
                  <div className="space-y-2.5">
                    <div className="notes-editor-toolbar flex items-center gap-1 rounded-xl border border-border/70 bg-card/80 p-1.5">
                      <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        className="h-7 w-7 rounded-md"
                        onClick={() => applyFormatToActiveNote("heading")}
                        aria-label="Add heading"
                      >
                        <Heading1 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        className="h-7 w-7 rounded-md"
                        onClick={() => applyFormatToActiveNote("bold")}
                        aria-label="Bold"
                      >
                        <Bold className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        className="h-7 w-7 rounded-md"
                        onClick={() => applyFormatToActiveNote("italic")}
                        aria-label="Italic"
                      >
                        <Italic className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        className="h-7 w-7 rounded-md"
                        onClick={() => applyFormatToActiveNote("highlight")}
                        aria-label="Highlight"
                      >
                        <Highlighter className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        className="h-7 w-7 rounded-md"
                        onClick={() => applyFormatToActiveNote("todo")}
                        aria-label="Checklist"
                      >
                        <ListTodo className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <Input
                      className="h-10 rounded-lg"
                      value={activeNoteTitle}
                      onChange={(event) => setActiveNoteTitle(event.target.value)}
                      placeholder="Rename note"
                      maxLength={80}
                    />
                    <Textarea
                      ref={noteEditorRef}
                      className="min-h-40 rounded-lg font-body"
                      value={activeNoteBody}
                      onChange={(event) => setActiveNoteBody(event.target.value)}
                      placeholder="Write with markdown-like formatting"
                      maxLength={1500}
                    />
                    <div className="rounded-lg border border-border/70 bg-background/75 p-2.5">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Preview</p>
                      <div className="space-y-1">{renderRichText(activeNoteBody)}</div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-medium text-muted-foreground">{activeNote.meta}</p>
                      <Button type="button" size="sm" className="rounded-lg" onClick={handleSaveActiveNote}>
                        Save changes
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border/70 bg-card/70 px-4 py-7 text-center text-sm text-muted-foreground">
                    Open any note from the list to start editing.
                  </div>
                )}
              </section>

              {isWorkspacePinOpen && (
                <Card className="notes-lock-card rounded-[18px] border-border/70">
                  <CardHeader className="space-y-1.5 pb-2">
                    <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                      <LockKeyhole className="h-4 w-4" /> {hasWorkspacePin ? "Enter workspace PIN" : "Create workspace PIN"}
                    </p>
                    <CardDescription className="text-xs">
                      {hasWorkspacePin ? "Enter your 4-digit PIN before accessing a private chat space." : "Set a 4-digit PIN for private chat access on this device."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-1">
                    <div className="flex justify-center">
                      <InputOTP maxLength={WORKSPACE_PIN_LENGTH} value={workspacePin} onChange={setWorkspacePin} inputMode="numeric" pattern="[0-9]*">
                        <InputOTPGroup>
                          {Array.from({ length: WORKSPACE_PIN_LENGTH }, (_, index) => (
                            <InputOTPSlot key={index} index={index} className="notes-pin-slot" />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                    </div>
                    {!hasWorkspacePin && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-muted-foreground">Confirm PIN</p>
                        <div className="flex justify-center">
                          <InputOTP maxLength={WORKSPACE_PIN_LENGTH} value={workspacePinConfirmation} onChange={setWorkspacePinConfirmation} inputMode="numeric" pattern="[0-9]*">
                            <InputOTPGroup>
                              {Array.from({ length: WORKSPACE_PIN_LENGTH }, (_, index) => (
                                <InputOTPSlot key={index} index={index} className="notes-pin-slot" />
                              ))}
                            </InputOTPGroup>
                          </InputOTP>
                        </div>
                      </div>
                    )}
                    <Button type="button" className="notes-unlock-btn chat-action-btn w-full rounded-xl" onClick={handleWorkspacePin}>
                      {hasWorkspacePin ? "Continue" : "Save PIN & continue"}
                    </Button>
                    <Button type="button" variant="ghost" className="w-full rounded-xl" onClick={() => setIsWorkspacePinOpen(false)}>
                      Cancel
                    </Button>
                  </CardContent>
                </Card>
              )}

              {isUnlockOpen && !isWorkspacePinOpen && (
                <Card className="notes-lock-card rounded-[18px] border-border/70">
                  <CardHeader className="space-y-1.5 pb-2">
                    <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                      <LockKeyhole className="h-4 w-4" /> Access Workspace
                    </p>
                    <CardDescription className="text-xs">Join with code, create with your own code, or generate a new one.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-1">
                    <Input
                      className="h-10 rounded-xl"
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                      placeholder="Enter secret code"
                      maxLength={16}
                    />
                    <Button
                      className="notes-unlock-btn chat-action-btn w-full rounded-xl"
                      onClick={handleJoinRoom}
                      disabled={isBusy || isCreatingRoom}
                    >
                      {isBusy ? "Checking..." : "Unlock"}
                    </Button>
                    <Separator className="my-1" />
                    <Input
                      className="h-10 rounded-xl"
                      value={customRoomCode}
                      onChange={(e) => setCustomRoomCode(e.target.value.toUpperCase())}
                      placeholder="Choose custom code (e.g. BABY2026)"
                      maxLength={16}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      className="chat-action-btn w-full rounded-xl"
                      onClick={handleCreateRoomWithCustomCode}
                      disabled={isBusy || isCreatingRoom}
                    >
                      {isCreatingRoom ? "Creating private room..." : "Create with custom code"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="chat-action-btn w-full rounded-xl"
                      onClick={handleCreatePrivateRoom}
                      disabled={isBusy || isCreatingRoom}
                    >
                      {isCreatingRoom ? "Creating private room..." : "Generate Space code"}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </aside>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main
      style={activeThemeStyle}
      className={`chat-shell chat-theme-${activeTheme} h-[100dvh] overflow-hidden text-foreground ${
        isThemeSwitching ? "chat-theme-switching" : ""
      } chat-bubble-style-${activeBubbleStyle}`}
    >
      <section className="container mx-auto flex h-full max-w-3xl flex-col gap-2 px-2.5 py-2.5 md:gap-3 md:px-4 md:py-4">
        <header className="chat-topbar flex flex-wrap items-center justify-between gap-2 border px-2.5 py-2.5 md:p-3.5">
          <div className="space-y-0.5">
            <h1 className="chat-topbar-title text-[15px] font-semibold leading-tight md:text-[18px]">Room {currentRoom.code}</h1>
            <p className="chat-topbar-subtitle text-[11px] font-medium md:text-[13px]">Private workspace conversation</p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <div className="chat-glass flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] md:px-2.5 md:py-1.5 md:text-xs">
              <div className="flex -space-x-1.5">
                {onlineMembers
                  .slice(0, 3)
                  .map((member) => (
                    <span
                      key={member.id}
                      className="flex h-5 w-5 items-center justify-center rounded-full border border-border/70 bg-card text-[9px] font-semibold text-foreground shadow-sm md:h-6 md:w-6 md:text-[10px]"
                      title={member.nickname}
                    >
                      {member.nickname.slice(0, 1).toUpperCase()}
                    </span>
                  ))}
              </div>
                <span className="inline-flex items-center gap-1 font-medium">
                  <Users className="h-3 w-3 md:h-3.5 md:w-3.5" /> {onlineCount}/5 online
              </span>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={() => setAppearance((current) => (current === "dark" ? "light" : "dark"))}
              className="chat-settings-trigger h-9 w-9 rounded-full bg-card/85 text-foreground hover:bg-card md:h-10 md:w-10"
              aria-label={appearance === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-pressed={appearance === "dark"}
            >
              {appearance === "dark" ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </Button>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  className="chat-settings-trigger h-9 w-9 rounded-full bg-card/85 text-foreground hover:bg-card md:h-10 md:w-10"
                  aria-label="Open settings"
                >
                  <Settings2 className="h-4.5 w-4.5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" sideOffset={10} className="chat-settings-panel w-[min(22rem,calc(100vw-1.25rem))] p-0">
                <div className="space-y-4 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-foreground">Settings</h2>
                    <Badge variant="secondary" className="rounded-full px-2.5 py-1 text-[11px]">
                      Room {currentRoom.code}
                    </Badge>
                  </div>

                  <div className="chat-settings-section flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2.5">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold leading-none text-foreground">Private notifications</p>
                      <p className="text-xs text-muted-foreground">Generic alerts only — no message text, names, or room codes.</p>
                      <p className="text-xs text-muted-foreground">Browser alerts work while Note Karo is open; background push is not connected.</p>
                    </div>
                    <Switch
                      checked={isNotificationsEnabled}
                      onCheckedChange={(checked) => void updateNotificationPreference(checked)}
                      aria-label="Enable private notifications"
                    />
                  </div>

                  <div className="chat-settings-section flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2.5">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold leading-none text-foreground">Typing indicator</p>
                      <p className="text-xs text-muted-foreground">Show when others are typing</p>
                    </div>
                    <Switch
                      checked={isTypingIndicatorEnabled}
                      onCheckedChange={(checked) => {
                        setIsTypingIndicatorEnabled(checked);
                        if (!checked) {
                          if (typingTimeoutRef.current) {
                            window.clearTimeout(typingTimeoutRef.current);
                          }
                          void setTyping(false);
                        }
                      }}
                      aria-label="Toggle typing indicator"
                    />
                  </div>

                  <Separator />

                  <section className="space-y-2.5" aria-label="Theme controls">
                    <div className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Palette className="h-3.5 w-3.5" /> Theme
                    </div>
                    <div className="space-y-1.5">
                      {THEME_OPTIONS.map((option) => {
                        const isActive = activeTheme === option.id;
                        return (
                          <Button
                            key={option.id}
                            type="button"
                            variant="ghost"
                            aria-pressed={isActive}
                            disabled={isThemeUpdating}
                            onClick={() => void updateRoomTheme(option.id)}
                            className={`chat-settings-theme-option h-auto w-full justify-between rounded-xl px-3 py-2.5 ${
                              isActive ? "chat-settings-theme-option-active" : "chat-settings-theme-option-idle"
                            }`}
                          >
                            <span className="text-left">
                              <span className="block text-sm font-semibold leading-tight">{option.label}</span>
                              <span className="block pt-0.5 text-xs font-normal text-muted-foreground">
                                {THEME_DESCRIPTIONS[option.id]}
                              </span>
                            </span>
                            <span className={`chat-settings-theme-indicator ${isActive ? "is-active" : ""}`} aria-hidden="true">
                              <Check className="h-3 w-3" />
                            </span>
                          </Button>
                        );
                      })}
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={openThemeEditor}
                      className="chat-action-btn w-full rounded-xl"
                    >
                      Edit theme
                    </Button>
                  </section>

                  <Separator />

                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        className="chat-settings-clear h-11 w-full justify-center rounded-xl text-sm font-semibold"
                        disabled={isClearingChat || messages.length === 0}
                      >
                        <Trash2 className="h-4 w-4" /> Clear chat
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="rounded-2xl border-border/80">
                      <AlertDialogHeader>
                        <AlertDialogTitle>Clear this room chat?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will remove all messages for everyone currently in this room. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          onClick={() => void clearChat()}
                        >
                          {isClearingChat ? "Clearing..." : "Clear chat"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>

                  <Button
                    type="button"
                    variant="ghost"
                    className="chat-settings-leave h-11 w-full justify-center rounded-xl text-sm font-semibold"
                    onClick={() => void leaveRoom()}
                  >
                    <LogOut className="h-4 w-4" /> Leave room
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </header>

        <section className="chat-glass rounded-xl border border-border/60 px-2.5 py-2" aria-label="Room members list">
          <div className="flex items-center gap-2 overflow-hidden">
            <p className="shrink-0 text-[11px] font-semibold text-muted-foreground">Members</p>
            <ul className="chat-members-strip flex min-w-0 items-center gap-1.5" aria-live="polite">
              {members.map((member) => {
                const isLiveActive = isMemberLiveActive(member);

                return (
                <li
                  key={member.id}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border/70 bg-card/90 px-2 py-0.5 text-[10px] font-medium text-foreground md:px-2.5 md:py-1 md:text-[11px]"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${isLiveActive ? "chat-member-dot-online" : "chat-member-dot-offline"}`}
                    aria-hidden="true"
                  />
                  <span>{member.nickname}</span>
                  <span className={`text-[9px] ${isLiveActive ? "chat-member-status-online" : "chat-member-status-offline"}`}>
                    {isLiveActive ? "Online" : "Offline"}
                  </span>
                </li>
                );
              })}
            </ul>
            <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
              {onlineCount} online • {offlineCount} offline
            </span>
          </div>
        </section>

        <Card className="chat-card flex min-h-0 flex-1 flex-col">
          <CardContent className="flex min-h-0 flex-1 flex-col gap-1.5 p-2 md:gap-2.5 md:p-3.5">
            <ScrollArea ref={messagesScrollAreaRef} className="chat-glass min-h-0 flex-1 rounded-2xl bg-[hsl(var(--chat-canvas))]">
              <div className="space-y-2 px-2 py-2.5 md:space-y-3 md:px-3 md:py-3">
                {messages.map((message) => {
                  const isMe = message.member_id === currentMember?.id;

                  const readers = (seenByMessage.get(message.id) ?? []).filter((name) => name !== currentMember.nickname);

                  return (
                    <article
                      key={message.id}
                      data-message-id={message.id}
                      ref={(node) => {
                        messageNodeRefs.current[message.id] = node;
                      }}
                      className={`chat-message-in flex ${isMe ? "justify-end" : "justify-start"}`}
                    >
                      <div className={`max-w-[80%] space-y-1 ${isMe ? "items-end" : "items-start"}`}>
                        <div
                          className={`chat-bubble ${
                            isMe
                              ? "chat-bubble-own"
                              : "chat-bubble-peer"
                          } ${isMe ? "chat-bubble-own-shape" : "chat-bubble-peer-shape"}`}
                        >
                          <p className="text-[10px] font-semibold leading-none opacity-80">{message.sender_name}</p>
                          {message.message_type === "image" ? (
                            <figure className="space-y-1 pt-0.5">
                              {getMessageMetadata(message).storage_path && mediaUrlMap[getMessageMetadata(message).storage_path || ""] ? (
                                <img
                                  src={mediaUrlMap[getMessageMetadata(message).storage_path || ""]}
                                  alt="Shared in chat"
                                  className="chat-media-image"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="chat-media-placeholder">Loading image…</div>
                              )}
                              <figcaption className="text-[10px] opacity-75">Image message</figcaption>
                            </figure>
                          ) : message.message_type === "voice_note" ? (
                            <div className="space-y-1 pt-0.5">
                              {getMessageMetadata(message).storage_path && mediaUrlMap[getMessageMetadata(message).storage_path || ""] ? (
                                <audio
                                  className="chat-media-audio"
                                  controls
                                  preload="none"
                                  src={mediaUrlMap[getMessageMetadata(message).storage_path || ""]}
                                />
                              ) : (
                                <div className="chat-media-placeholder">Loading voice note…</div>
                              )}
                              <p className="text-[10px] opacity-75">
                                {Math.max(1, Math.round(getMessageMetadata(message).duration_seconds || 0))}s voice note
                              </p>
                            </div>
                          ) : (
                            <p className="break-words pt-0.5 text-[13px] leading-[1.3] md:text-[14px]">{message.content}</p>
                          )}
                          <p className="mt-1 text-[9px] font-medium tracking-normal opacity-65">{formatTime(message.created_at)}</p>
                        </div>
                        {isMe && (
                          <p className="px-0.5 text-[10px] text-muted-foreground">
                            {readers.length > 0 ? `Seen by ${readers.join(", ")}` : "Delivered"}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </ScrollArea>

            <Separator className="my-0.5" />

            {isTypingIndicatorEnabled && typingNames.length > 0 && (
              <p className="px-1 text-[11px] font-medium text-muted-foreground" role="status" aria-live="polite">
                {typingNames.length === 1 ? `${typingNames[0]} is typing…` : `${typingNames.slice(0, 2).join(", ")} are typing…`}
              </p>
            )}

            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
              <form
                className="chat-dm-composer flex flex-1 items-center gap-1.5 rounded-full px-1.5 py-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
              >
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => {
                    void handlePickImage(event);
                  }}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="chat-media-btn h-8 w-8 rounded-full"
                  onClick={() => imageInputRef.current?.click()}
                  disabled={isUploadingImage || isUploadingVoice || isRecordingVoice}
                  aria-label="Share image"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className={`chat-media-btn h-8 w-8 rounded-full ${isRecordingVoice ? "chat-voice-recording" : ""}`}
                  onClick={() => {
                    if (isRecordingVoice) {
                      stopVoiceRecording();
                    } else {
                      void startVoiceRecording();
                    }
                  }}
                  disabled={isUploadingVoice || isUploadingImage}
                  aria-label={isRecordingVoice ? "Stop recording" : "Record voice note"}
                >
                  {isRecordingVoice ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="chat-media-btn h-8 w-8 rounded-full"
                  onClick={() => setIsGamesOpen(true)}
                  aria-label="Open mini games"
                  title="Play a game together"
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                </Button>
                <Input
                  ref={messageInputRef}
                  className="chat-dm-input h-9 rounded-full border-0 bg-transparent px-3"
                  value={draft}
                  onFocus={() => keepLatestVisible("auto")}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (isTypingIndicatorEnabled) {
                      void setTyping(true);
                    }

                    if (typingTimeoutRef.current) {
                      window.clearTimeout(typingTimeoutRef.current);
                    }
                    if (isTypingIndicatorEnabled) {
                      typingTimeoutRef.current = window.setTimeout(() => {
                        void setTyping(false);
                      }, 900);
                    }
                  }}
                  placeholder="Type a message"
                  maxLength={1000}
                  autoComplete="off"
                />
                <Button
                  type="submit"
                  size="icon"
                  className="chat-send-btn chat-action-btn h-8 w-8 rounded-full"
                  aria-label="Send message"
                  onMouseDown={(e) => e.preventDefault()}
                  disabled={isUploadingImage || isUploadingVoice || isRecordingVoice}
                >
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </form>
            </div>
            {(isUploadingImage || isUploadingVoice || isRecordingVoice) && (
              <p className="px-1 text-[11px] font-medium text-muted-foreground" aria-live="polite">
                {isUploadingImage
                  ? "Uploading image..."
                  : isUploadingVoice
                    ? "Uploading voice note..."
                    : `Recording voice note ${voiceDuration}s / 30s`}
              </p>
            )}
          </CardContent>
        </Card>
        <RoomGamesDialog
          open={isGamesOpen}
          onOpenChange={setIsGamesOpen}
          members={members}
          currentMemberId={currentMember.id}
          refreshSignal={gameRefreshSignal}
          onLoadGame={loadRoomGame}
          onSaveGame={saveRoomGame}
        />
      </section>

      <AlertDialog open={isThemeEditorOpen} onOpenChange={setIsThemeEditorOpen}>
        <AlertDialogContent className="rounded-2xl border-border/80">
          <AlertDialogHeader>
            <AlertDialogTitle>Edit {THEME_OPTIONS.find((theme) => theme.id === activeTheme)?.label} theme</AlertDialogTitle>
            <AlertDialogDescription>
              Customize accent and bubble style for this theme. It will be saved and reused automatically.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground" htmlFor="theme-accent-color">
                Accent color
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="theme-accent-color"
                  type="color"
                  value={editorAccentColor}
                  onChange={(event) => setEditorAccentColor(event.target.value)}
                  className="h-10 w-12 cursor-pointer rounded-lg border border-border bg-transparent p-1"
                />
                <Input
                  value={editorAccentColor}
                  onChange={(event) => setEditorAccentColor(event.target.value)}
                  placeholder="#4f7dff"
                  className="h-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Bubble style</p>
              <div className="grid gap-2">
                {BUBBLE_STYLE_OPTIONS.map((option) => {
                  const isActive = editorBubbleStyle === option.id;
                  return (
                    <Button
                      key={option.id}
                      type="button"
                      variant="ghost"
                      onClick={() => setEditorBubbleStyle(option.id)}
                      className={`h-auto justify-between rounded-xl border px-3 py-2.5 text-left ${
                        isActive ? "border-primary/60 bg-primary/10" : "border-border/80 bg-background"
                      }`}
                    >
                      <span>
                        <span className="block text-sm font-semibold">{option.label}</span>
                        <span className="block text-xs text-muted-foreground">{option.description}</span>
                      </span>
                      {isActive && <Check className="h-4 w-4 text-primary" />}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={saveThemeCustomization}>Save theme</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
};

export default Index;
