import { createFileRoute } from "@tanstack/react-router";
import { LoginExperience } from "@/components/LoginExperience";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Welcome back — CODETA" }] }),
  component: LoginExperience,
});
