import { createFileRoute } from "@tanstack/react-router";
import { AccountPage } from "@/components/app/AccountPage";

export const Route = createFileRoute("/_authenticated/driver/account")({
  head: () => ({ meta: [{ title: "حساب کاربری · راننده | برسو" }, { name: "description", content: "حساب کاربری · راننده در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "حساب کاربری · راننده | برسو" }, { property: "og:description", content: "حساب کاربری · راننده در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AccountPage,
});
