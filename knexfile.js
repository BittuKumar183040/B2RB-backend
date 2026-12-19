import { databaseConnection } from "./src/db/connection.js";
import "dotenv/config";

export default {
  client: "pg",
  connection: databaseConnection(process.env),
  migrations: { directory: "./migrations" },
};
