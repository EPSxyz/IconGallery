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

export type MessageKind = "contact" | "claim";
export type MessageFields = Record<string, string>;

const LIMITS: Record<string, number> = { name: 120, email: 200, message: 4000, icon_name: 120, relationship: 60, phone: 40, verification_url: 300 };

const FIELDS: Record<MessageKind, { required: string[]; optional: string[] }> = {
  contact: { required: ["name", "email", "message"], optional: [] },
  claim: { required: ["icon_name", "relationship", "email"], optional: ["name", "phone", "verification_url", "message"] },
};

const MISSING: Record<string, string> = {
  name: "Please enter your name.",
  email: "Please enter your email so we can reply.",
  message: "Please write a short message.",
  icon_name: "Please tell us whose profile this is.",
  relationship: "Please choose a relationship.",
};

export function isMessageKind(v: unknown): v is MessageKind {
  return v === "contact" || v === "claim";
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
  return { fields, errors };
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
