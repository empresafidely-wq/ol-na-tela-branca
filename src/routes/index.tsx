import { createFileRoute } from "@tanstack/react-router";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Oi" },
      { name: "description", content: "Uma tela branca que diz oi." },
      { property: "og:title", content: "Oi" },
      { property: "og:description", content: "Uma tela branca que diz oi." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <h1 className="text-8xl font-bold text-foreground">Oi Oi</h1>
    </main>
  );
}
