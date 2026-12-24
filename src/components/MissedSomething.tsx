import ContactForm from "@/components/ContactForm";

// Lets a reader send a correction from the page it is about. It arrives with the page's name attached.
export default function MissedSomething({ about }: { about: string }) {
  return (
    <details className="group px-6 py-5 sm:px-10">
      <summary className="cursor-pointer text-sm text-[#2c2c2c] font-sans">
        <span className="font-semibold">Did we miss something?</span>{" "}
        <span className="text-[#6b6252] underline underline-offset-2 group-open:no-underline">Send a correction or an addition.</span>
      </summary>
      <div className="mt-5 max-w-md">
        <ContactForm about={about} />
      </div>
    </details>
  );
}
