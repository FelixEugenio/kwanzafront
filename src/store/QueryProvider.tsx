"use client";

// Cache de dados do servidor (TanStack Query). Os dados ficam «frescos» durante 30 s; ao voltar ao separador
// ou ao recuperar a ligação são revalidados em segundo plano. Erros 4xx não são repetidos.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ApiError } from "@/services/api/http";

export function QueryProvider({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            gcTime: 10 * 60_000,
            refetchOnWindowFocus: true,
            retry: (tentativas, e) => !(e instanceof ApiError && e.status >= 400 && e.status < 500) && tentativas < 2,
          },
        },
      }),
  );
  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
}
