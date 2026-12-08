import { AppError } from './AppError';

export const badRequest = (message: string, details?: unknown) => new AppError(400, message, details);
export const unauthorized = (message = 'Authentication required.') => new AppError(401, message);
export const forbidden = (message = 'You do not have permission to perform this action.') =>
  new AppError(403, message);
export const notFound = (message = 'Requested record was not found.') => new AppError(404, message);
export const conflict = (message: string, details?: unknown) => new AppError(409, message, details);
