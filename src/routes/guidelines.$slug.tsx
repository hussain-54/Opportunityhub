import { createFileRoute, redirect } from "@tanstack/react-router";

/** Public alias for individual guideline articles. */
export const Route = createFileRoute("/guidelines/$slug")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/blog/$slug", params: { slug: params.slug }, replace: true });
  },
});
