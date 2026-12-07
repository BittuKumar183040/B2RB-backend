import jwt from "jsonwebtoken";
import { env } from "../env.js";
import logger from "../logger/index.js";
import { checkEmailPassword, getUserInfoByEmail, insertUser } from "../repo/user.js";

export async function handleLogin(email, password) {
  if (!email || !password) {
    return { success: false, message: "Invalid email or password" };
  }
  if (email && password) {
    const { valid } = await checkEmailPassword(email, password);
    if (!valid) {
      return { success: false, message: "Invalid email or password" };
    }
    const token = jwt.sign({ email }, env.JWT_SECRET, { expiresIn: "7d" });
    return { success: true, token };
  }
  return { success: false, message: "Invalid email or password" };
}

export async function registerUser(name, email, password) {
  logger.info(`Registering user with name: ${name}, email: ${email}`);
  const created = await insertUser({ email, name, password });
  if (!created)
    return { success: false, message: "Unable to register with this email" };
  return { success: true, message: "User registered successfully" };
}

export async function getUser(email) {
  logger.info(`Fetching user by email: ${email}`);
  const user = await getUserInfoByEmail(email);
  return user;
}

export default {
  handleLogin,
  registerUser,
  getUser,
};
