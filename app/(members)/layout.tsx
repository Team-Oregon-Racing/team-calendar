import { Suspense } from "react";
import { NoticeList } from "@/components/NoticeList";
import { SampleLinks } from "@/components/SampleLinks";
import { SiteHeader } from "@/components/SiteHeader";
import { TestBanner } from "@/components/TestBanner";
import { getNotices } from "@/lib/notices";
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
      <Suspense fallback={null}>
        <Messages />
      </Suspense>
      {/* Room at the bottom for the phone navigation bar. */}
      <div className="flex flex-1 flex-col pb-[calc(72px+var(--nav-gap))] md:pb-0">{children}</div>
    </>
  );
}

/** What the member still has to read, such as being chosen to lead. */
async function Messages() {
  return <NoticeList sent={await getNotices()} />;
}
