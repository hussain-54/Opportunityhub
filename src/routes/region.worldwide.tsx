import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/region/worldwide")({
  beforeLoad: () => {
    throw redirect({ to: "/region/$slug", params: { slug: "global" }, replace: true });
  },
});
