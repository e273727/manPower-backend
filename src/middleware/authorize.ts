import { NextFunction, Request, Response } from 'express';
import { forbidden, unauthorized } from '../errors/httpErrors';
import { RoleName } from '../types/express';

export function authorize(...roles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    if (!roles.includes(req.user.role_name)) {
      next(forbidden());
      return;
    }
    next();
  };
}
