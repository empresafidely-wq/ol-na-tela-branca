import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/mercadopago/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleMercadoPagoWebhook } = await import("@/lib/platform.server");
        return handleMercadoPagoWebhook(request);
      },
    },
  },
});
