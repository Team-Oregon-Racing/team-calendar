import { SiteHeader } from "@/components/SiteHeader";

/** Layout for every page that needs a signed-in member. */
export default function MembersLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      {children}
    </>
  );
}
