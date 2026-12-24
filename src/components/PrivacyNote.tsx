import Link from "next/link";

/** The short line under each form's submit button. */
export default function PrivacyNote({ section }: { section?: string }) {
  return (
    <p className="text-xs text-[#6b6252] font-sans leading-relaxed">
      Our <Link href={section ? `/privacy#${section}` : "/privacy"} className="underline underline-offset-2 hover:text-[#2c2c2c]">Privacy Policy</Link> explains
      how we use what you send.
    </p>
  );
}
