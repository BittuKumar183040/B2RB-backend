export function databaseConnection(env) {
  const connection = env.DATABASE_URL
    ? { connectionString: env.DATABASE_URL }
    : {
        host: env.DB_HOST,
        port: env.DB_PORT,
        database: env.DB_NAME,
        user: env.DB_USER,
        password: env.DB_PASSWORD,
      };

  if (env.DATABASE_CA_CERT) {
    // pg lets URL SSL options override the explicit CA.
    if (connection.connectionString) {
      const url = new URL(connection.connectionString);
      for (const key of ["ssl", "sslmode", "sslrootcert", "sslcert", "sslkey"])
        url.searchParams.delete(key);
      connection.connectionString = url.href;
    }
    connection.ssl = { ca: env.DATABASE_CA_CERT.replaceAll("\\n", "\n"), rejectUnauthorized: true };
  }
  return connection;
}
