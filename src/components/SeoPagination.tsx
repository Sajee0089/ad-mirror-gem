import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface SeoPaginationProps {
  currentPage: number;
  totalPages: number;
}

export default function SeoPagination({ currentPage, totalPages }: SeoPaginationProps) {
  const { pathname } = useLocation();
  if (totalPages <= 1) return null;

  const href = (page: number) => `${pathname}${page > 1 ? `?page=${page}` : ""}`;
  const pages: (number | string)[] = [];
  if (totalPages <= 5) {
    for (let page = 1; page <= totalPages; page++) pages.push(page);
  } else {
    pages.push(1);
    if (currentPage > 3) pages.push("start-ellipsis");
    for (let page = Math.max(2, currentPage - 1); page <= Math.min(totalPages - 1, currentPage + 1); page++) {
      pages.push(page);
    }
    if (currentPage < totalPages - 2) pages.push("end-ellipsis");
    pages.push(totalPages);
  }

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1.5 mt-6 mb-4 flex-wrap">
      {currentPage > 1 ? (
        <Button asChild variant="outline" size="sm" className="gap-1">
          <Link to={href(currentPage - 1)} rel="prev"><ChevronLeft className="w-4 h-4" />Prev</Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled className="gap-1"><ChevronLeft className="w-4 h-4" />Prev</Button>
      )}

      {pages.map((page) => typeof page === "string" ? (
        <span key={page} className="px-2 text-muted-foreground">…</span>
      ) : (
        <Button key={page} asChild variant={currentPage === page ? "default" : "outline"} size="sm" className="min-w-[36px]">
          <Link to={href(page)} aria-current={currentPage === page ? "page" : undefined}>{page}</Link>
        </Button>
      ))}

      {currentPage < totalPages ? (
        <Button asChild variant="outline" size="sm" className="gap-1">
          <Link to={href(currentPage + 1)} rel="next">Next<ChevronRight className="w-4 h-4" /></Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled className="gap-1">Next<ChevronRight className="w-4 h-4" /></Button>
      )}
    </nav>
  );
}
