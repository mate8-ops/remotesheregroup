import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { adminListUsers } from "@/lib/admin.functions";
import { sendTransactionalEmail } from "@/lib/email/send";
import { getAdminKey } from "@/lib/store";

type Recipient = { id: string; full_name: string | null; email: string | null };

export function AdminEmailComposer() {
  const listUsers = useServerFn(adminListUsers);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [recipientId, setRecipientId] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void listUsers({ data: { adminKey: getAdminKey() } })
      .then((result) => {
        if (!active) return;
        const available: Recipient[] = result.items
          .filter((recipient) => Boolean(recipient.email))
          .map(({ id, full_name, email }) => ({ id, full_name, email }));
        setRecipients(available);
        setRecipientId(available[0]?.id ?? "");
      })
      .catch(() => {
        if (active) setError("The user list could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [listUsers]);

  const selectedRecipient = useMemo(
    () => recipients.find((recipient) => recipient.id === recipientId),
    [recipients, recipientId],
  );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedRecipient?.email || !subject.trim() || !message.trim() || sending) return;
    setSending(true);
    setError(null);
    setSuccess(null);
    const queued = await sendTransactionalEmail({
      templateName: "admin-message",
      recipientEmail: selectedRecipient.email,
      idempotencyKey: `admin-user-message:${selectedRecipient.id}:${crypto.randomUUID()}`,
      templateData: {
        deliveryType: "user",
        recipientId: selectedRecipient.id,
        subjectLine: subject.trim(),
        message: message.trim(),
      },
    });
    if (queued) {
      setSuccess(`Email queued for ${selectedRecipient.email}.`);
      setSubject("");
      setMessage("");
    } else {
      setError("The email could not be queued. The recipient may have opted out or sending may be temporarily unavailable.");
    }
    setSending(false);
  };

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Send an email</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Send one account, order, or support message to one selected user. Emails come from noreply@remotespheregroup.com; bulk and promotional mail are not included.
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {success && <p role="status" className="text-sm text-accent">{success}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading users…</p>
      ) : recipients.length ? (
        <form onSubmit={submit} className="max-w-2xl space-y-4 border border-border bg-surface p-5 sm:p-6">
          <label className="block space-y-2">
            <span className="text-sm font-semibold">Recipient</span>
            <Select value={recipientId} onValueChange={setRecipientId}>
              <SelectTrigger aria-label="Choose one email recipient">
                <SelectValue placeholder="Choose a user" />
              </SelectTrigger>
              <SelectContent>
                {recipients.map((recipient) => (
                  <SelectItem key={recipient.id} value={recipient.id}>
                    {recipient.full_name || recipient.email} — {recipient.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-semibold">Subject</span>
            <Input required maxLength={120} value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Subject" />
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-semibold">Message</span>
            <Textarea required minLength={1} maxLength={4000} rows={6} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Write a direct account, order, or support message." />
          </label>
          <div className="flex justify-end">
            <Button type="submit" disabled={sending || !selectedRecipient} className="font-bold">
              {sending ? "Queueing email…" : "Send email"}
            </Button>
          </div>
        </form>
      ) : (
        <p className="border border-dashed border-border px-5 py-8 text-sm text-muted-foreground">No registered users with an email address are available.</p>
      )}
    </section>
  );
}