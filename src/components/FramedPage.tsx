// The double-ruled frame used by the site's text pages.
export default function FramedPage({
  eyebrow,
  title,
  wide = false,
  children,
}: {
  eyebrow: string;
  title: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`${wide ? "max-w-3xl" : "max-w-xl"} mx-auto px-4 sm:px-6 py-12 sm:py-20`}>
      <div className="border border-[#d4c9b0]">
        <div className={`m-[3px] border border-[#d4c9b0] ${wide ? "p-6 sm:p-14" : "p-6 sm:p-12"}`}>
          <p className="text-[11px] tracking-widest uppercase text-[#6b6252] font-sans mb-3">{eyebrow}</p>
          <h1
            className={`${wide ? "text-3xl sm:text-5xl mb-8" : "text-3xl mb-3"} font-bold text-[#2c2c2c] leading-tight`}
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {title}
          </h1>
          {children}
        </div>
      </div>
    </div>
  );
}
