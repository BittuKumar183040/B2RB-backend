const { createHash } = require("node:crypto");
const bcrypt = require("bcrypt");

exports.up = async function (knex) {
  await knex.schema.alterTable("cred", table => table.string("password_hash"));
  while (true) {
    const batch = await knex("cred").select("email", "password").whereNotNull("password").limit(64);
    if (!batch.length)
      break;
    for (const { email, password } of batch) {
      const digest = createHash("sha256").update(password).digest("base64");
      const hash = await bcrypt.hash(digest, 12);
      await knex("cred").where({ email }).update({ password: null, password_hash: hash });
    }
  }
};

exports.down = async function () {
  throw new Error("Password hashing is irreversible. Restore a pre-migration backup for a full rollback.");
};
