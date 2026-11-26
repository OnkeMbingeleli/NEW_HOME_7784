import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// Chat tables/RPCs are newer than the generated Supabase types, so use an untyped handle.
export const chatDb = supabase as unknown as SupabaseClient;

export type ChatTopic = "security" | "head_office" | "route_office";

export type ChatThread = {
  id: string;
  topic: ChatTopic;
  participant_id: string | null;
  office_id: string | null;
  subject: string;
  last_message_at: string;
  last_sender_kind: "user" | "staff" | "office" | null;
  last_sender_id: string | null;
  last_preview: string;
};

export type ChatMessage = {
  id: string;
  thread_id: string;
  sender_kind: "user" | "staff" | "office";
  sender_id: string | null;
  sender_name: string;
  body: string;
  created_at: string;
};

export const TOPIC_LABEL: Record<ChatTopic, string> = {
  security: "Security",
  head_office: "Head Office",
  route_office: "Route Office",
};

export function formatChatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "2-digit", month: "short" }) +
        " " +
        d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
