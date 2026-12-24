// One error type for everything the API says "no" to. The error handler turns it into JSON:
// { "error": { "code": "SLOT_NOT_FREE", "message": "..." } }
// The frontend reads `code` (stable, for logic and translation) and shows `message` (for people).

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (code, message, details) => new ApiError(400, code, message, details);
export const unauthorized = (code, message) => new ApiError(401, code, message);
export const notFound = (code, message) => new ApiError(404, code, message);
export const tooMany = (code, message) => new ApiError(429, code, message);
export const conflict = (code, message) => new ApiError(409, code, message);

/** Used by repositories that are not connected to a database yet. */
export const databaseNotReady = (what) =>
  new ApiError(503, 'DATABASE_NOT_READY', `The database is not connected yet (${what}).`);
