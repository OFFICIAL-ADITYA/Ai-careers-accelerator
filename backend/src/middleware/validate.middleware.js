import { Errors } from '../utils/AppError.js';

/**
 * Validates `req.body`, `req.query`, and `req.params` using Zod schemas.
 * Returns normalized parsed data back onto `req` before reaching controllers.
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const details = [];

    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) continue;

      const parsed = schema.safeParse(req[part]);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          details.push({
            field: [part, ...issue.path].filter(Boolean).join('.'),
            message: issue.message,
          });
        }
      } else if (part === 'query') {
        // Express 5 defines `req.query` as a getter; store validated query cleanly on `req.validatedQuery`
        req.validatedQuery = parsed.data;
      } else {
        req[part] = parsed.data;
      }
    }

    if (details.length > 0) {
      return next(Errors.validation('Invalid input parameters', details));
    }

    return next();
  };
}
