import { useQuery } from "@tanstack/react-query";
import { loadBatch, type PublicPart } from "@/lib/homeFeed";
import { Button } from "@/components/ui/button";

export function usePublicResults<T>(part: PublicPart, filters: Record<string, string>, enabled = true) {
  return useQuery<T[]>({
    queryKey: ["public-results", part, filters],
    queryFn: ({ signal }) => loadBatch(part, signal, filters),
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
}

export function LoadError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-center gap-3 py-10 px-4">
      <p>We couldn’t load this page. Please try again.</p>
      <Button variant="outline" onClick={retry}>Retry</Button>
    </div>
  );
}
