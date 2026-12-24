import { Suspense } from "react";
import { SampleLinks } from "@/components/SampleLinks";
import { SiteHeader } from "@/components/SiteHeader";
import { TestBanner } from "@/components/TestBanner";
import { testLoginEnabled } from "@/lib/test-login";

/** Layout for every page that needs a signed-in member. */
export default function MembersLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {/* Local and staging only: who you are testing as. */}
      <Suspense fallback={null}>
        <TestBanner />
        {testLoginEnabled() && <SampleLinks />}
      </Suspense>
      <SiteHeader />
      {/* Room at the bottom for the phone navigation bar. */}
      <div className="flex flex-1 flex-col pb-[calc(72px+var(--nav-gap))] md:pb-0">{children}</div>
    </>
  );
}
