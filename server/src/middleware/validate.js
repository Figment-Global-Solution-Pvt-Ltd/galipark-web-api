import { badRequest } from '../errors.js';

/**
 * validate({ body: schema, query: schema, params: schema })
 * Checks the request, and puts the cleaned values on req.valid.body / .query / .params.
 */
export const validate = (schemas) => (req, res, next) => {
  req.valid = {};
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(badRequest('VALIDATION_FAILED', `Invalid ${part}: ${details[0].field || part} ${details[0].message}`, details));
    }
    req.valid[part] = result.data;
  }
  return next();
};
