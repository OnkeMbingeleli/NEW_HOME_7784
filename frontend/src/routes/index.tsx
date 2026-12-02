import { createFileRoute } from "@tanstack/react-router";
import { LoginExperience } from "@/components/LoginExperience";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Your connected workspace — CODETA" }] }),
  component: LoginExperience,
});
