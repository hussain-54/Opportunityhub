import { createFileRoute, redirect } from "@tanstack/react-router";

/** Legacy /auth — send public users to account login. Never expose admin path. */
export const Route = createFileRoute("/auth")({
  beforeLoad: () => {
    throw redirect({ to: "/account/login" });
  },
});
