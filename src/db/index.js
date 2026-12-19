import pg from "pg";
import { env } from "../env.js";
import { databaseConnection } from "./connection.js";

const { Pool } = pg;

const pool = new Pool({
  ...databaseConnection(env),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on("error", (err) => {
  console.error("Unexpected PG error", err);
  process.exit(1);
});

export default pool;
