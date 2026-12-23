import { Suspense } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { TestBanner } from "@/components/TestBanner";

/** Layout for every page that needs a signed-in member. */
export default function MembersLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {/* Local and staging only: who you are testing as. */}
      <Suspense fallback={null}>
        <TestBanner />
      </Suspense>
      <SiteHeader />
      {/* Room at the bottom for the phone navigation bar. */}
      <div className="flex flex-1 flex-col pb-[calc(72px+var(--nav-gap))] md:pb-0">{children}</div>
    </>
  );
}
