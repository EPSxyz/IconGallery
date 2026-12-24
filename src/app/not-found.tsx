import SiteLayout from "./(site)/layout";
import NotFoundMessage from "@/components/NotFoundMessage";

// For addresses that match no page. Those inside (site) already have the header and footer.
export default function NotFound() {
  return (
    <SiteLayout>
      <NotFoundMessage />
    </SiteLayout>
  );
}
