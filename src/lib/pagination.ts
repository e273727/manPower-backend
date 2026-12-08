import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../config/constants';

export interface PaginationParams {
  page: number;
  pageSize: number;
  skip: number;
}

export function normalizePagination(page = 1, pageSize = DEFAULT_PAGE_SIZE): PaginationParams {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(pageSize)));
  return {
    page: safePage,
    pageSize: safeSize,
    skip: (safePage - 1) * safeSize,
  };
}
