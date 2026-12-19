import { HttpError } from "../utils/httpError.js";

export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    if (params) {
      const result = params.safeParse(req.params);
      if (!result.success) {
        return next(new HttpError(400, formatZodError(result.error)));
      }
      req.params = result.data;
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (!result.success) {
        return next(new HttpError(400, formatZodError(result.error)));
      }
      req.query = result.data;
    }

    if (body) {
      const result = body.safeParse(req.body);
      if (!result.success) {
        return next(new HttpError(400, formatZodError(result.error)));
      }
      req.body = result.data;
    }

    next();
  };
}

function formatZodError(error) {
  const first = error.issues[0];
  if (!first) return "Invalid request data";
  if (first.code === "unrecognized_keys") {
    return `Unknown field(s): ${first.keys.join(", ")}`;
  }
  const path = first.path.length ? `${first.path.join(".")}: ` : "";
  return `${path}${first.message}`;
}
