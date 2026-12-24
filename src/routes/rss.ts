import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/rss")({
  beforeLoad: () => {
    throw redirect({ href: "/feed.xml", statusCode: 301 });
  },
});
