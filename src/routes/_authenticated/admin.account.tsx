import { createFileRoute } from "@tanstack/react-router";
import { AccountPage } from "@/components/app/AccountPage";

export const Route = createFileRoute("/_authenticated/admin/account")({
  head: () => ({ meta: [{ title: "حساب کاربری · مدیر | برسو" }, { name: "description", content: "حساب کاربری · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "حساب کاربری · مدیر | برسو" }, { property: "og:description", content: "حساب کاربری · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AccountPage,
});
