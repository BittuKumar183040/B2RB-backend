import app from "./app.js";
import { runMigrations } from "./db/knex/migrate.js";
import { env, hasAccounts } from "./env.js";

if (!hasAccounts)
  throw new Error("Configure the database connection and JWT_SECRET before starting the server.");

await runMigrations();

const server = app.listen(env.PORT, () => {
  console.log(`Listening: http://localhost:${env.PORT}`);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${env.PORT} is already in use. Please choose another port or stop the process using it.`);
  }
  else {
    console.error("Failed to start server:", err);
  }
  process.exit(1);
});
