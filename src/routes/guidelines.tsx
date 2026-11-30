import { createFileRoute, redirect } from "@tanstack/react-router";

/** Public alias — Guidelines IA maps to the existing blog CMS. */
export const Route = createFileRoute("/guidelines")({
  beforeLoad: () => {
    throw redirect({ to: "/blog", replace: true });
  },
});
