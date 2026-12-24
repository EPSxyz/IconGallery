// Shared by the forms and /api/messages. The database enforces the same limits.

export const RELATIONSHIP_OPTIONS = [
  "Self",
  "Manager",
  "Agent",
  "Publicist",
  "Legal Representative",
  "Foundation Staff",
  "Family Member",
  "Business Associate",
  "Other",
];

export type MessageKind = "contact" | "claim" | "donation";
export type MessageFields = Record<string, string>;

const LIMITS: Record<string, number> = { name: 120, email: 200, message: 4000, icon_name: 120, relationship: 60, phone: 40, verification_url: 300, charity_name: 300, donated_on: 10, amount: 20, email_ok: 3 };

const FIELDS: Record<MessageKind, { required: string[]; optional: string[] }> = {
  contact: { required: ["name", "email", "message"], optional: [] },
  claim: { required: ["icon_name", "relationship", "email"], optional: ["name", "phone", "verification_url", "message"] },
  donation: { required: ["icon_name", "charity_name", "donated_on", "amount"], optional: ["message", "email", "email_ok"] },
};

const MISSING: Record<string, string> = {
  name: "Please enter your name.",
  email: "Please enter your email so we can reply.",
  message: "Please write a short message.",
  icon_name: "Please tell us whose profile this is.",
  relationship: "Please choose a relationship.",
  charity_name: "Please tell us which charity.",
  donated_on: "Please choose a date.",
  amount: "Please enter an amount.",
};

export function isMessageKind(v: unknown): v is MessageKind {
  return v === "contact" || v === "claim" || v === "donation";
}

// Returns the trimmed fields this kind of message may carry, and any problems by field.
export function checkMessage(kind: MessageKind, input: Record<string, unknown>) {
  const { required, optional } = FIELDS[kind];
  const fields: MessageFields = {};
  const errors: Record<string, string> = {};
  for (const key of [...required, ...optional]) {
    const raw = input[key];
    const value = typeof raw === "string" ? raw.trim() : "";
    if (value) fields[key] = value;
    else if (required.includes(key)) errors[key] = MISSING[key];
    if (value.length > LIMITS[key]) errors[key] = `Please keep this under ${LIMITS[key]} characters.`;
  }
  if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) errors.email = "Please check this email address.";
  if (fields.verification_url && !/^https?:\/\//i.test(fields.verification_url)) fields.verification_url = `https://${fields.verification_url}`;
  if (kind === "donation") checkDonation(fields, errors);
  return { fields, errors };
}

const DAY = 24 * 60 * 60 * 1000;

function checkDonation(fields: MessageFields, errors: Record<string, string>) {
  if (fields.donated_on && !errors.donated_on) {
    const when = /^\d{4}-\d{2}-\d{2}$/.test(fields.donated_on) ? Date.parse(fields.donated_on) : NaN;
    if (Number.isNaN(when) || fields.donated_on < "1950-01-01") errors.donated_on = "Please check this date.";
    // a day's grace, because the visitor's date can be ahead of the server's
    else if (when > Date.now() + DAY) errors.donated_on = "Please choose a date that isn't in the future.";
  }
  if (fields.amount && !errors.amount) {
    const amount = fields.amount.replace(/^\$\s*/, "").replace(/,(?=\d{3}(\D|$))/g, "");
    if (/^\d{1,9}(\.\d{1,2})?$/.test(amount) && Number(amount) > 0) fields.amount = amount;
    else errors.amount = "Please enter an amount, such as 25.";
  }
  if (fields.email_ok === "yes" && !fields.email) errors.email = "Please add your email, or untick the box below.";
  // an address nobody may use isn't worth keeping
  if (fields.email && fields.email_ok !== "yes" && !errors.email) errors.email = "Tick the box below so we can email you, or clear your address.";
  if (!fields.email) fields.email_ok = "no";
}

export async function sendMessage(kind: MessageKind, fields: MessageFields, company: string): Promise<boolean> {
  try {
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, company, ...fields }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export const SEND_FAILED = "Sorry, that didn't go through. Nothing has been sent, so please try again in a little while.";
