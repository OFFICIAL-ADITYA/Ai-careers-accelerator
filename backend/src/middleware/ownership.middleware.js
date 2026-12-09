import { Errors } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Verifies resource ownership (`resource.userId === req.user.id`) to prevent IDOR.
 */
export function assertOwnership(
  resource,
  requesterUserId,
  { allowAdmin = false, requesterRole = 'user', ownerField = 'userId' } = {}
) {
  if (!resource) {
    throw Errors.notFound();
  }

  if (allowAdmin && requesterRole === 'admin') {
    return resource;
  }

  const ownerId = resource[ownerField] ?? resource._id;
  if (!ownerId || String(ownerId) !== String(requesterUserId)) {
    throw Errors.forbidden('You do not have permission to access this resource');
  }

  return resource;
}

/**
 * Middleware factory loading a resource and attaching `req.ownedResource` after IDOR check.
 */
export function requireOwnership(fetchResourceFn, options = {}) {
  return asyncHandler(async (req, _res, next) => {
    const resource = await fetchResourceFn(req);
    req.ownedResource = assertOwnership(resource, req.user?.id, {
      ...options,
      requesterRole: req.user?.role,
    });
    next();
  });
}
