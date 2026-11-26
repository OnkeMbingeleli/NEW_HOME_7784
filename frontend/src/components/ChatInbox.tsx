import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Building2, MessagesSquare, Plus, Send, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth";
import {
  chatDb,
  formatChatTime,
  TOPIC_LABEL,
  type ChatMessage,
  type ChatThread,
  type ChatTopic,
} from "@/lib/chat";

type Mode = "field" | "staff";
type Filter = "all" | ChatTopic;
type Person = { id: string; name: string; roles: string[] };
type OfficeOption = { id: string; name: string; town: string | null };

const THREAD_COLUMNS =
  "id, topic, participant_id, office_id, subject, last_message_at, last_sender_kind, last_sender_id, last_preview";

function TopicIcon({ topic, className }: { topic: ChatTopic; className?: string }) {
  if (topic === "security") return <ShieldAlert className={className} />;
  if (topic === "route_office") return <Building2 className={className} />;
  return <MessagesSquare className={className} />;
}

/**
 * Internal chat.
 *  - mode "field": marshals/patrollers talk to Security, Head Office and their route office.
 *  - mode "staff": Head Office sees every thread and can start new ones.
 */
export function ChatInbox({ mode }: { mode: Mode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [officeNames, setOfficeNames] = useState<Record<string, string>>({});
  const [reads, setReads] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const [composerOpen, setComposerOpen] = useState(false);

  const loadThreads = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await chatDb
      .from("chat_threads")
      .select(THREAD_COLUMNS)
      .order("last_message_at", { ascending: false })
      .limit(200);
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as ChatThread[];
    setThreads(rows);

    const participantIds = [...new Set(rows.map((t) => t.participant_id).filter((x): x is string => !!x))];
    const officeIds = [...new Set(rows.map((t) => t.office_id).filter((x): x is string => !!x))];

    const [profilesRes, officesRes, readsRes] = await Promise.all([
      participantIds.length
        ? chatDb.from("profiles").select("id, full_name, surname, email").in("id", participantIds)
        : Promise.resolve({ data: [] as never[] }),
      officeIds.length
        ? chatDb.from("subhead_offices").select("id, name").in("id", officeIds)
        : Promise.resolve({ data: [] as never[] }),
      chatDb.from("chat_thread_reads").select("thread_id, last_read_at").eq("user_id", userId),
    ]);

    const nameMap: Record<string, string> = {};
    for (const p of (profilesRes.data ?? []) as Array<{ id: string; full_name: string | null; surname: string | null; email: string | null }>) {
      nameMap[p.id] = `${p.full_name ?? ""} ${p.surname ?? ""}`.trim() || p.email || "User";
    }
    setNames((prev) => ({ ...prev, ...nameMap }));

    const officeMap: Record<string, string> = {};
    for (const o of (officesRes.data ?? []) as Array<{ id: string; name: string }>) officeMap[o.id] = o.name;
    setOfficeNames((prev) => ({ ...prev, ...officeMap }));

    const readMap: Record<string, string> = {};
    for (const r of (readsRes.data ?? []) as Array<{ thread_id: string; last_read_at: string }>) {
      readMap[r.thread_id] = r.last_read_at;
    }
    setReads(readMap);
    setLoading(false);
  }, [userId]);

  const markRead = useCallback(
    async (threadId: string) => {
      if (!userId) return;
      const now = new Date().toISOString();
      setReads((prev) => ({ ...prev, [threadId]: now }));
      await chatDb
        .from("chat_thread_reads")
        .upsert({ thread_id: threadId, user_id: userId, last_read_at: now }, { onConflict: "thread_id,user_id" });
    },
    [userId],
  );

  const loadMessages = useCallback(
    async (threadId: string) => {
      const { data, error } = await chatDb
        .from("chat_messages")
        .select("id, thread_id, sender_kind, sender_id, sender_name, body, created_at")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true })
        .limit(300);
      if (error) return toast.error(error.message);
      if (selectedRef.current === threadId) setMessages((data ?? []) as ChatMessage[]);
    },
    [],
  );

  function selectThread(id: string | null) {
    selectedRef.current = id;
    setSelectedId(id);
    setMessages([]);
    if (id) {
      void loadMessages(id);
      void markRead(id);
    }
  }

  useEffect(() => { void loadThreads(); }, [loadThreads]);

  // Realtime: new messages (RLS filters what this user may receive) + thread changes.
  useEffect(() => {
    if (!userId) return;
    let refreshTimer: number | undefined;
    const refreshSoon = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => void loadThreads(), 250);
    };

    const channel = chatDb
      .channel(`chat-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, (payload) => {
        const msg = payload.new as ChatMessage;
        if (msg.thread_id === selectedRef.current) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          void markRead(msg.thread_id);
        }
        refreshSoon();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_threads" }, refreshSoon)
      .subscribe();

    return () => {
      window.clearTimeout(refreshTimer);
      void chatDb.removeChannel(channel);
    };
  }, [userId, loadThreads, markRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, selectedId]);

  const selected = threads.find((t) => t.id === selectedId) ?? null;

  function titleOf(t: ChatThread): string {
    const person = t.participant_id ? (names[t.participant_id] ?? "User") : null;
    const office = t.office_id ? (officeNames[t.office_id] ?? "Route office") : null;
    if (mode === "field") {
      if (t.topic === "route_office") return office ?? "Route office";
      return TOPIC_LABEL[t.topic];
    }
    if (t.topic === "route_office") return `${office} ↔ ${person ?? "Head Office"}`;
    return person ?? "User";
  }

  function subtitleOf(t: ChatThread): string {
    return mode === "staff" && t.topic !== "route_office" ? TOPIC_LABEL[t.topic] : "";
  }

  function isUnread(t: ChatThread): boolean {
    if (!t.last_sender_kind || t.last_sender_id === userId) return false;
    const read = reads[t.id];
    return !read || new Date(read).getTime() < new Date(t.last_message_at).getTime();
  }

  const visibleThreads = useMemo(
    () => (filter === "all" ? threads : threads.filter((t) => t.topic === filter)),
    [threads, filter],
  );
  const unreadTotal = threads.filter(isUnread).length;

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !selected || !userId || sending) return;
    setSending(true);
    const { data, error } = await chatDb
      .from("chat_messages")
      .insert({
        thread_id: selected.id,
        sender_kind: mode === "staff" ? "staff" : "user",
        sender_id: userId,
        body,
      })
      .select("id, thread_id, sender_kind, sender_id, sender_name, body, created_at")
      .single();
    setSending(false);
    if (error) return toast.error(error.message);
    setDraft("");
    const msg = data as ChatMessage;
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    void markRead(selected.id);
  }

  async function openFieldThread(topic: "security" | "head_office") {
    const { data, error } = await chatDb.rpc("open_chat_thread", { p_topic: topic });
    if (error) return toast.error(error.message);
    await loadThreads();
    selectThread(data as string);
  }

  const showList = !selectedId;

  return (
    <div className="flex h-[calc(100dvh-9rem)] min-h-[440px] overflow-hidden rounded-xl border border-border bg-card">
      {/* Conversation list */}
      <aside className={`${showList ? "flex" : "hidden"} w-full flex-col border-r border-border md:flex md:w-80 md:shrink-0`}>
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
          <div className="flex items-center gap-2 font-semibold">
            <MessagesSquare className="h-4 w-4 text-primary" />
            Messages
            {unreadTotal > 0 && (
              <span className="rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-semibold text-destructive-foreground">
                {unreadTotal}
              </span>
            )}
          </div>
          {mode === "staff" && (
            <Button size="sm" variant="secondary" onClick={() => setComposerOpen((v) => !v)}>
              <Plus className="mr-1 h-4 w-4" />New
            </Button>
          )}
        </div>

        {mode === "field" && (
          <div className="grid grid-cols-2 gap-2 border-b border-border p-3">
            <Button size="sm" variant="secondary" onClick={() => openFieldThread("security")}>
              <ShieldAlert className="mr-1 h-4 w-4" />Security
            </Button>
            <Button size="sm" variant="secondary" onClick={() => openFieldThread("head_office")}>
              <MessagesSquare className="mr-1 h-4 w-4" />Head Office
            </Button>
          </div>
        )}

        {mode === "staff" && composerOpen && (
          <StaffComposer
            onOpened={async (threadId) => {
              setComposerOpen(false);
              await loadThreads();
              selectThread(threadId);
            }}
          />
        )}

        {mode === "staff" && (
          <div className="flex gap-1 overflow-x-auto border-b border-border px-3 py-2">
            {(["all", "security", "head_office", "route_office"] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`whitespace-nowrap rounded-md border px-2 py-1 text-xs ${filter === f ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary"}`}
              >
                {f === "all" ? "All" : TOPIC_LABEL[f]}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {loading && <p className="p-4 text-sm text-muted-foreground">Loading…</p>}
          {!loading && visibleThreads.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">
              {mode === "field"
                ? "No conversations yet. Message Security or Head Office to get started."
                : "No conversations yet."}
            </p>
          )}
          {visibleThreads.map((t) => {
            const unread = isUnread(t);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectThread(t.id)}
                className={`flex w-full items-start gap-3 border-b border-border px-3 py-3 text-left hover:bg-secondary/60 ${t.id === selectedId ? "bg-secondary" : ""}`}
              >
                <TopicIcon topic={t.topic} className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate text-sm ${unread ? "font-bold" : "font-medium"}`}>{titleOf(t)}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{formatChatTime(t.last_message_at)}</span>
                  </div>
                  {subtitleOf(t) && <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{subtitleOf(t)}</p>}
                  <p className={`truncate text-xs ${unread ? "text-foreground" : "text-muted-foreground"}`}>
                    {t.last_preview || "No messages yet"}
                  </p>
                </div>
                {unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-destructive" aria-label="Unread" />}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Conversation */}
      <section className={`${showList ? "hidden" : "flex"} min-w-0 flex-1 flex-col md:flex`}>
        {!selected ? (
          <div className="grid flex-1 place-items-center p-6 text-center text-sm text-muted-foreground">
            Select a conversation to read and reply.
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
              <Button size="icon" variant="ghost" className="md:hidden" onClick={() => selectThread(null)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <TopicIcon topic={selected.topic} className="h-4 w-4 text-primary" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{titleOf(selected)}</p>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{TOPIC_LABEL[selected.topic]}</p>
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {messages.length === 0 && (
                <p className="text-center text-sm text-muted-foreground">No messages yet. Say hello.</p>
              )}
              {messages.map((m) => {
                const mine = m.sender_id === userId && m.sender_kind !== "office";
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-secondary text-secondary-foreground"}`}>
                      {!mine && (
                        <p className="mb-0.5 text-[10px] font-semibold opacity-80">
                          {m.sender_name}
                          {m.sender_kind === "staff" && " · Head Office"}
                          {m.sender_kind === "office" && " · Route Office"}
                        </p>
                      )}
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      <p className="mt-1 text-right text-[10px] opacity-70">{formatChatTime(m.created_at)}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <form onSubmit={send} className="flex gap-2 border-t border-border p-3">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type a message…"
                maxLength={2000}
                autoComplete="off"
              />
              <Button type="submit" disabled={sending || !draft.trim()}>
                <Send className="h-4 w-4" />
                <span className="sr-only">Send</span>
              </Button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}

/** Head Office: start a conversation with a marshal/patroller or a route office. */
function StaffComposer({ onOpened }: { onOpened: (threadId: string) => void | Promise<void> }) {
  const [kind, setKind] = useState<"head_office" | "security" | "route_office">("head_office");
  const [people, setPeople] = useState<Person[]>([]);
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [personId, setPersonId] = useState("");
  const [officeId, setOfficeId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const [{ data: profiles }, { data: roles }, { data: officeRows }] = await Promise.all([
        chatDb.from("profiles").select("id, full_name, surname, email"),
        chatDb.from("user_roles").select("user_id, role").in("role", ["marshal", "patroller"]),
        chatDb.from("subhead_offices").select("id, name, town").order("name"),
      ]);
      const roleMap = new Map<string, string[]>();
      for (const r of (roles ?? []) as Array<{ user_id: string; role: string }>) {
        roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role]);
      }
      setPeople(
        ((profiles ?? []) as Array<{ id: string; full_name: string | null; surname: string | null; email: string | null }>)
          .filter((p) => roleMap.has(p.id))
          .map((p) => ({
            id: p.id,
            name: `${p.full_name ?? ""} ${p.surname ?? ""}`.trim() || p.email || "User",
            roles: roleMap.get(p.id) ?? [],
          }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      setOffices((officeRows ?? []) as OfficeOption[]);
    })();
  }, []);

  async function open() {
    setBusy(true);
    try {
      if (kind === "route_office") {
        if (!officeId) return toast.error("Pick a route office");
        const { data, error } = await chatDb.rpc("open_office_chat_thread", {
          p_office: officeId,
          p_participant: personId || null,
        });
        if (error) return toast.error(error.message);
        await onOpened(data as string);
      } else {
        if (!personId) return toast.error("Pick a marshal or patroller");
        const { data, error } = await chatDb.rpc("open_chat_thread", {
          p_topic: kind,
          p_participant: personId,
        });
        if (error) return toast.error(error.message);
        await onOpened(data as string);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 border-b border-border bg-background/50 p-3">
      <div>
        <Label className="text-xs">Message</Label>
        <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="head_office">A marshal / patroller</SelectItem>
            <SelectItem value="security">A marshal / patroller (Security)</SelectItem>
            <SelectItem value="route_office">A route office</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {kind === "route_office" && (
        <div>
          <Label className="text-xs">Route office</Label>
          <Select value={officeId} onValueChange={setOfficeId}>
            <SelectTrigger><SelectValue placeholder="Pick office" /></SelectTrigger>
            <SelectContent>
              {offices.map((o) => (
                <SelectItem key={o.id} value={o.id}>{o.name}{o.town ? ` · ${o.town}` : ""}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div>
        <Label className="text-xs">{kind === "route_office" ? "About a marshal (optional)" : "Person"}</Label>
        <Select value={personId} onValueChange={setPersonId}>
          <SelectTrigger><SelectValue placeholder={kind === "route_office" ? "Whole office" : "Pick person"} /></SelectTrigger>
          <SelectContent>
            {people.map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.name} · {p.roles.join("/")}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {kind === "route_office" && personId && (
          <button type="button" className="mt-1 text-xs text-muted-foreground underline" onClick={() => setPersonId("")}>
            Clear (message the whole office)
          </button>
        )}
      </div>

      <Button size="sm" className="w-full" onClick={open} disabled={busy}>
        {busy ? "Opening…" : "Open conversation"}
      </Button>
    </div>
  );
}
