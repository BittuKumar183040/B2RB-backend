import pool from "./index.js";

export async function testDbConnection() {
  await pool.query("SELECT 1");
}
