import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import { sendTransactionalEmail } from "@/lib/email/send";

type ApplicationMessage = Database["public"]["Tables"]["application_messages"]["Row"];
type ApplicationOption = {
  id: string;
  role_title: string;
  name: string;
  email: string;
  created_at: string;
  status: string;
};

const MESSAGE_FIELDS = "id,application_id,sender_id,sender_type,body,created_at";

export function ApplicantConversation({ applicationId }: { applicationId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="mt-4 border-t border-border pt-3" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer text-sm font-semibold text-accent">Conversation with the team</summary>
      {open && <ApplicationThread applicationId={applicationId} senderType="applicant" />}
    </details>
  );
}

export function AdminApplicationMessages() {
  const [applications, setApplications] = useState<ApplicationOption[]>([]);
  const [applicationId, setApplicationId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase
      .from("applications")
      .select("id,role_title,name,email,created_at,status")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) setError("Applications could not be loaded.");
        else {
          const rows = (data ?? []) as ApplicationOption[];
          setApplications(rows);
          setApplicationId(rows[0]?.id ?? "");
        }
        setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const selected = applications.find((application) => application.id === applicationId);

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Applicant conversations</h2>
        <p className="mt-1 text-sm text-muted-foreground">Messages stay with the application and remain visible to the applicant and admin team.</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading applications…</p>
      ) : applications.length ? (
        <div className="space-y-4">
          <Select value={applicationId} onValueChange={setApplicationId}>
            <SelectTrigger aria-label="Choose an application">
              <SelectValue placeholder="Choose an application" />
            </SelectTrigger>
            <SelectContent>
              {applications.map((application) => (
                <SelectItem key={application.id} value={application.id}>
                  {application.name} — {application.role_title} · {new Date(application.created_at).toLocaleDateString()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selected && <ApplicationThread key={selected.id} applicationId={selected.id} senderType="admin" recipientEmail={selected.email} />}
        </div>
      ) : (
        <p className="border border-dashed border-border px-5 py-8 text-sm text-muted-foreground">No applications are available for conversations yet.</p>
      )}
    </section>
  );
}

function ApplicationThread({ applicationId, senderType, recipientEmail }: { applicationId: string; senderType: "admin" | "applicant"; recipientEmail?: string }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ApplicationMessage[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadMessages = useCallback(async () => {
    if (!user || !applicationId) {
      setMessages([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: queryError } = await supabase
      .from("application_messages")
      .select(MESSAGE_FIELDS)
      .eq("application_id", applicationId)
      .order("created_at", { ascending: true });
    if (queryError) setError("This conversation could not be loaded.");
    else {
      setError(null);
      setMessages(data ?? []);
    }
    setLoading(false);
  }, [applicationId, user]);

  useEffect(() => { void loadMessages(); }, [loadMessages]);

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = text.trim();
    if (!user || !body || sending) return;
    setSending(true);
    setError(null);
    const { data: savedMessage, error: insertError } = await supabase.from("application_messages").insert({
      application_id: applicationId,
      sender_id: user.id,
      sender_type: senderType,
      body,
    }).select("id").single();
    if (insertError) {
      setError("Your message could not be sent. Please try again.");
    } else {
      setText("");
      await loadMessages();
      if (senderType === "admin" && recipientEmail && savedMessage?.id) {
        const queued = await sendTransactionalEmail({
          templateName: "admin-message",
          recipientEmail,
          idempotencyKey: `application-message:${savedMessage.id}`,
          templateData: {
            deliveryType: "application",
            recipientId: applicationId,
            subjectLine: "A message about your application",
            message: body,
          },
        });
        setNotice(queued ? "Message saved and email queued." : "Message saved, but the email could not be queued.");
      }
    }
    setSending(false);
  };

  return (
    <div className="mt-4 space-y-4">
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading conversation…</p>
      ) : messages.length ? (
        <ol className="max-h-96 space-y-3 overflow-y-auto border border-border bg-background p-4">
          {messages.map((message) => {
            const mine = message.sender_id === user?.id;
            const sender = message.sender_type === "admin" ? "Remote Sphere Group" : senderType === "applicant" ? "You" : "Applicant";
            return (
              <li key={message.id} className={`max-w-[90%] border px-3 py-2 ${mine ? "ml-auto border-accent/40 bg-accent/10" : "mr-auto border-border bg-surface"}`}>
                <div className="flex flex-wrap justify-between gap-3 text-xs">
                  <span className="font-bold">{sender}</span>
                  <time className="text-muted-foreground">{new Date(message.created_at).toLocaleString()}</time>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm">{message.body}</p>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">No messages yet. Send a note to start the conversation.</p>
      )}

      {user ? (
        <form onSubmit={sendMessage} className="space-y-3">
          <Textarea required minLength={1} maxLength={4000} rows={3} value={text} onChange={(event) => setText(event.target.value)} placeholder="Write a message" />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
          <div className="flex justify-end">
            <Button type="submit" disabled={sending || !text.trim()}>{sending ? "Sending…" : "Send message"}</Button>
          </div>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">Sign in to view or reply to this conversation.</p>
      )}
    </div>
  );
}