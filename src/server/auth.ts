import { betterAuth } from "better-auth";
import { createAuthOptions } from "../../auth-options.mjs";
import { database } from "./database";
export const auth = betterAuth(createAuthOptions(database()));
