import knex from "knex";

import { env } from "../../env.js";
import { databaseConnection } from "../connection.js";

const db = knex({
  client: "pg",
  connection: databaseConnection(env),
  pool: { min: 0, max: 3 },
});

export default db;
