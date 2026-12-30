import { setupConvexAuth } from "@convex-dev/auth/server";
import { setupUsernamePassword } from "@convex-dev/auth/methods/username-password/server";
import { components, internal } from "./_generated/api";

const auth = setupConvexAuth({
  component: components.auth,
  usersTable: "users",
});

export const { signOut, refreshSession, isAuthenticated } = auth;

/**
 * Self-hosted password authentication (#3, ADR-0006).
 *
 * Uses `@convex-dev/auth`'s `usernamePassword` method so accounts work
 * immediately on self-hosted instances without requiring an external email
 * provider (usernames accept email addresses as well as plain handles).
 * Email verification / password recovery via Resend can be layered in once
 * an email provider is configured.
 */
export const {
  signUpWithUsernamePassword,
  signInWithUsernamePassword,
  changePassword,
} = setupUsernamePassword(auth, {
  component: components.authPassword,
  usernameComponent: components.authUsername,
}).attachUserCallbacks({
  createUser: internal.users.createUserFromAuth,
});
