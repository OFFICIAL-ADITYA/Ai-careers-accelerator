import { Errors } from '../utils/AppError.js';

/**
 * Enforces security-role-based access control (`user` vs `admin`).
 * Never uses `careerProfileType` for authorization (`FR-005`).
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(Errors.unauthorized());
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(Errors.forbidden('Insufficient permissions for this operation'));
    }

    return next();
  };
}
