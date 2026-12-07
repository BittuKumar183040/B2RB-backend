import { env } from "./env.js";

export function notFound(_req, res) {
  res.status(404).json({ message: "Route not found" });
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent)
    return next(error);

  const status = error.status >= 400 && error.status < 600 ? error.status : 500;
  const message = status >= 500 ? "Internal server error" : error.message;
  res.status(status).json({
    message,
    ...(env.NODE_ENV === "development" && { stack: error.stack }),
  });
}
