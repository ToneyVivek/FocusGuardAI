import React from 'react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  showPageNumbers?: boolean;
  maxPageButtons?: number;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  showPageNumbers = true,
  maxPageButtons = 5,
}) => {
  const handlePrevious = () => {
    if (currentPage > 1) {
      onPageChange(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    }
  };

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];

    if (totalPages <= maxPageButtons + 2) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);

      let startPage = Math.max(
        2,
        currentPage - Math.floor(maxPageButtons / 2)
      );

      let endPage = Math.min(
        totalPages - 1,
        startPage + maxPageButtons - 1
      );

      if (endPage - startPage + 1 < maxPageButtons) {
        startPage = Math.max(
          2,
          endPage - maxPageButtons + 1
        );
      }

      if (startPage > 2) {
        pages.push('...');
      }

      for (let i = startPage; i <= endPage; i++) {
        pages.push(i);
      }

      if (endPage < totalPages - 1) {
        pages.push('...');
      }

      pages.push(totalPages);
    }

    return pages;
  };

  if (totalPages <= 1) {
    return null;
  }

  return (
    <div className="flex justify-center py-4">
      <div className="flex items-center gap-6">
        {/* Previous */}
        <button
          onClick={handlePrevious}
          disabled={currentPage === 1}
          className="
            text-sm
            font-medium
            tracking-wide
            text-slate-600
            transition-colors
            hover:text-slate-900
            disabled:cursor-not-allowed
            disabled:opacity-30
          "
          aria-label="Previous page"
        >
          PREV
        </button>

        {/* Page Numbers */}
        {showPageNumbers && (
          <div className="flex items-center gap-2">
            {getPageNumbers().map((page, index) => {
              if (page === '...') {
                return (
                  <span
                    key={`ellipsis-${index}`}
                    className="
                      flex
                      h-9
                      w-5
                      items-center
                      justify-center
                      text-sm
                      text-slate-400
                    "
                  >
                    ...
                  </span>
                );
              }

              const pageNumber = page as number;
              const isActive = currentPage === pageNumber;

              return (
                <button
                  key={pageNumber}
                  onClick={() => onPageChange(pageNumber)}
                  className={`
                    flex
                    h-9
                    w-9
                    items-center
                    justify-center
                    rounded-full
                    text-sm
                    font-medium
                    transition-all
                    duration-150
                    ${
                      isActive
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }
                  `}
                  aria-label={`Page ${pageNumber}`}
                  aria-current={
                    isActive ? 'page' : undefined
                  }
                >
                  {pageNumber}
                </button>
              );
            })}
          </div>
        )}

        {/* Next */}
        <button
          onClick={handleNext}
          disabled={currentPage === totalPages}
          className="
            text-sm
            font-medium
            tracking-wide
            text-slate-600
            transition-colors
            hover:text-slate-900
            disabled:cursor-not-allowed
            disabled:opacity-30
          "
          aria-label="Next page"
        >
          NEXT
        </button>
      </div>
    </div>
  );
};