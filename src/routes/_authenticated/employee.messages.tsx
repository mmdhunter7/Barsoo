import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/app/AppShell";
import { MessagesPanel } from "@/components/app/MessagesPanel";
import { meQuery, messagesQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/employee/messages")({
  head: () => ({ meta: [{ title: "پیام به مدیر · کارمند | برسو" }, { name: "description", content: "پیام به مدیر · کارمند در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "پیام به مدیر · کارمند | برسو" }, { property: "og:description", content: "پیام به مدیر · کارمند در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(messagesQuery),
  component: Page,
});

function Page() {
  const { data: me } = useSuspenseQuery(meQuery);
  if (!me) return null;
  return (
    <div>
      <PageHeader title="پیام به مدیر" description="پیام شما پس از خوانده شدن توسط مدیر سبز می‌شود." />
      <MessagesPanel myId={me.id} />
    </div>
  );
}
