import { createFileRoute } from "@tanstack/react-router";
import { AccountPage } from "@/components/app/AccountPage";

export const Route = createFileRoute("/_authenticated/employee/account")({
  head: () => ({ meta: [{ title: "حساب کاربری · کارمند | برسو" }, { name: "description", content: "حساب کاربری · کارمند در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "حساب کاربری · کارمند | برسو" }, { property: "og:description", content: "حساب کاربری · کارمند در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AccountPage,
});
