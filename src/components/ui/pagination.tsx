import { LinkButton } from "@/components/ui/button";
import { pageHref } from "@/lib/pagination";

type PaginationProps = {
  basePath: string;
  filters?: Record<string, string | undefined>;
  page: number;
  totalPages: number;
};

export function Pagination({ basePath, filters = {}, page, totalPages }: PaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm">
      <span className="text-muted">
        Page {page} of {totalPages}
      </span>
      <div className="flex gap-2">
        {page > 1 && (
          <LinkButton variant="secondary" size="sm" href={pageHref(basePath, filters, page - 1)}>
            Previous
          </LinkButton>
        )}
        {page < totalPages && (
          <LinkButton variant="secondary" size="sm" href={pageHref(basePath, filters, page + 1)}>
            Next
          </LinkButton>
        )}
      </div>
    </nav>
  );
}
