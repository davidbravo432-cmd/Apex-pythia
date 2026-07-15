/**
 * Authentication library for Apex Sports Intelligence.
 *
 * Provides server functions for:
 * - signup, login, logout
 * - session management (cookies)
 * - password reset
 * - team management (invite, roles)
 *
 * Uses Bun.password for hashing, crypto for random tokens,
 * and the team-db via sql tagged template for database access.
 */

import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import type { DbRow } from "~/db";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  avatar_url: string | null;
  created_at: string;
}

export interface Team {
  id: string;
  name: string;
  slug: string;
  tier: string;
  created_at: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  user_id: string;
  role: string;
  user_name: string;
  user_email: string;
  created_at: string;
}

interface AuthResult {
  ok: boolean;
  error?: string;
  user?: User;
  teams?: Team[];
  token?: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function generateId(): string {
  return crypto.randomUUID();
}

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(name + "=")) {
      return trimmed.slice(name.length + 1);
    }
  }
  return null;
}

// Session expiry: 7 days from now
function sessionExpiry(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString();
}

// ─── Server Functions ────────────────────────────────────────────────────────

/**
 * Sign up a new user and optionally create a team.
 */
export const signup = createServerFn({ method: "POST" }).handler(
  async (
    _ctx: unknown,
    args: {
      email: string;
      password: string;
      name: string;
      teamName?: string;
    },
  ): Promise<AuthResult> => {
    try {
      const { email, password, name, teamName } = args;

      // Validate
      if (!email || !password || !name) {
        return { ok: false, error: "Email, password, and name are required." };
      }
      if (password.length < 8) {
        return { ok: false, error: "Password must be at least 8 characters." };
      }

      // Check if email already exists
      const existing = await sql`SELECT id FROM users WHERE email = ${email}`;
      if (existing.length > 0) {
        return { ok: false, error: "An account with this email already exists." };
      }

      // Hash password using Bun.password
      const passwordHash = await Bun.password.hash(password, {
        algorithm: "bcrypt",
        cost: 10,
      });

      const userId = generateId();
      await sql`INSERT INTO users (id, email, name, password_hash, role) VALUES (${userId}, ${email}, ${name}, ${passwordHash}, 'user')`;

      // Create team if teamName provided, otherwise create a personal team
      const teamSlug = (teamName || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const teamId = generateId();
      await sql`INSERT INTO teams (id, name, slug, tier) VALUES (${teamId}, ${teamName || name + "'s Team"}, ${teamSlug + "-" + userId.slice(0, 8)}, 'free')`;

      // Add user as team owner
      const memberId = generateId();
      await sql`INSERT INTO team_members (id, team_id, user_id, role) VALUES (${memberId}, ${teamId}, ${userId}, 'owner')`;

      // Create session
      const token = generateToken();
      const sessionId = generateId();
      await sql`INSERT INTO sessions (id, user_id, token, expires_at) VALUES (${sessionId}, ${userId}, ${token}, ${sessionExpiry()})`;

      return {
        ok: true,
        user: { id: userId, email, name, role: "user", avatar_url: null, created_at: new Date().toISOString() },
        teams: [{ id: teamId, name: teamName || name + "'s Team", slug: teamSlug, tier: "free", created_at: new Date().toISOString() }],
        token,
      };
    } catch (err) {
      console.error("signup error:", err);
      return { ok: false, error: "An unexpected error occurred. Please try again." };
    }
  },
);

/**
 * Log in with email and password.
 */
export const login = createServerFn({ method: "POST" }).handler(
  async (
    _ctx: unknown,
    args: { email: string; password: string },
  ): Promise<AuthResult> => {
    try {
      const { email, password } = args;

      if (!email || !password) {
        return { ok: false, error: "Email and password are required." };
      }

      // Find user
      const users = await sql`SELECT id, email, name, password_hash, role, avatar_url, created_at FROM users WHERE email = ${email}`;
      if (users.length === 0) {
        return { ok: false, error: "Invalid email or password." };
      }

      const user = users[0];

      // Verify password
      const valid = await Bun.password.verify(password, user.password_hash as string);
      if (!valid) {
        return { ok: false, error: "Invalid email or password." };
      }

      // Create session
      const token = generateToken();
      const sessionId = generateId();
      await sql`INSERT INTO sessions (id, user_id, token, expires_at) VALUES (${sessionId}, ${user.id}, ${token}, ${sessionExpiry()})`;

      // Get user's teams
      const teams = await sql`
        SELECT t.id, t.name, t.slug, t.tier, t.created_at
        FROM teams t
        JOIN team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = ${user.id}
      `;

      return {
        ok: true,
        user: {
          id: user.id as string,
          email: user.email as string,
          name: user.name as string,
          role: user.role as string,
          avatar_url: user.avatar_url as string | null,
          created_at: user.created_at as string,
        },
        teams: teams.map((t: DbRow) => ({
          id: t.id as string,
          name: t.name as string,
          slug: t.slug as string,
          tier: t.tier as string,
          created_at: t.created_at as string,
        })),
        token,
      };
    } catch (err) {
      console.error("login error:", err);
      return { ok: false, error: "An unexpected error occurred. Please try again." };
    }
  },
);

/**
 * Get the current user from a session token.
 */
export const getCurrentUser = createServerFn({ method: "GET" }).handler(
  async (ctx: unknown): Promise<AuthResult> => {
    try {
      // Try to read from request context
      // In TanStack Start, we can access the request from the context
      const request = (ctx as { request?: Request })?.request;
      const cookieHeader = request?.headers?.get("cookie") || null;
      const token = getCookieValue(cookieHeader, "session_token");

      if (!token) {
        return { ok: false, error: "Not authenticated." };
      }

      // Find valid session
      const sessions = await sql`
        SELECT s.user_id, s.expires_at
        FROM sessions s
        WHERE s.token = ${token} AND s.expires_at > datetime('now')
      `;

      if (sessions.length === 0) {
        return { ok: false, error: "Session expired or invalid." };
      }

      const userId = sessions[0].user_id as string;

      // Get user
      const users = await sql`SELECT id, email, name, role, avatar_url, created_at FROM users WHERE id = ${userId}`;
      if (users.length === 0) {
        return { ok: false, error: "User not found." };
      }

      const user = users[0];

      // Get user's teams
      const teams = await sql`
        SELECT t.id, t.name, t.slug, t.tier, t.created_at
        FROM teams t
        JOIN team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = ${user.id}
      `;

      return {
        ok: true,
        user: {
          id: user.id as string,
          email: user.email as string,
          name: user.name as string,
          role: user.role as string,
          avatar_url: user.avatar_url as string | null,
          created_at: user.created_at as string,
        },
        teams: teams.map((t: DbRow) => ({
          id: t.id as string,
          name: t.name as string,
          slug: t.slug as string,
          tier: t.tier as string,
          created_at: t.created_at as string,
        })),
      };
    } catch (err) {
      console.error("getCurrentUser error:", err);
      return { ok: false, error: "Not authenticated." };
    }
  },
);

/**
 * Log out by deleting the session.
 */
export const logout = createServerFn({ method: "POST" }).handler(
  async (ctx: unknown): Promise<{ ok: boolean; error?: string }> => {
    try {
      const request = (ctx as { request?: Request })?.request;
      const cookieHeader = request?.headers?.get("cookie") || null;
      const token = getCookieValue(cookieHeader, "session_token");

      if (token) {
        await sql`DELETE FROM sessions WHERE token = ${token}`;
      }

      return { ok: true };
    } catch (err) {
      console.error("logout error:", err);
      return { ok: false, error: "Failed to log out." };
    }
  },
);

/**
 * Get team members for a team.
 */
export const getTeamMembers = createServerFn({ method: "GET" }).handler(
  async (
    ctx: unknown,
    args: { teamId: string },
  ): Promise<{ ok: boolean; members?: TeamMember[]; error?: string }> => {
    try {
      const request = (ctx as { request?: Request })?.request;
      const cookieHeader = request?.headers?.get("cookie") || null;
      const token = getCookieValue(cookieHeader, "session_token");

      if (!token) {
        return { ok: false, error: "Not authenticated." };
      }

      // Verify session
      const sessions = await sql`
        SELECT s.user_id FROM sessions s
        WHERE s.token = ${token} AND s.expires_at > datetime('now')
      `;
      if (sessions.length === 0) {
        return { ok: false, error: "Session expired." };
      }

      // Check user is a member of this team
      const { user_id } = sessions[0];
      const membership = await sql`
        SELECT role FROM team_members WHERE team_id = ${args.teamId} AND user_id = ${user_id}
      `;
      if (membership.length === 0) {
        return { ok: false, error: "You are not a member of this team." };
      }

      // Get all members
      const members = await sql`
        SELECT tm.id, tm.team_id, tm.user_id, tm.role, tm.created_at,
               u.name as user_name, u.email as user_email
        FROM team_members tm
        JOIN users u ON u.id = tm.user_id
        WHERE tm.team_id = ${args.teamId}
        ORDER BY tm.created_at ASC
      `;

      return {
        ok: true,
        members: members.map((m: DbRow) => ({
          id: m.id as string,
          team_id: m.team_id as string,
          user_id: m.user_id as string,
          role: m.role as string,
          user_name: m.user_name as string,
          user_email: m.user_email as string,
          created_at: m.created_at as string,
        })),
      };
    } catch (err) {
      console.error("getTeamMembers error:", err);
      return { ok: false, error: "Failed to load team members." };
    }
  },
);

/**
 * Invite a team member by email.
 */
export const inviteTeamMember = createServerFn({ method: "POST" }).handler(
  async (
    ctx: unknown,
    args: { teamId: string; email: string; role?: string },
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const request = (ctx as { request?: Request })?.request;
      const cookieHeader = request?.headers?.get("cookie") || null;
      const token = getCookieValue(cookieHeader, "session_token");

      if (!token) {
        return { ok: false, error: "Not authenticated." };
      }

      // Verify session & get user
      const sessions = await sql`
        SELECT s.user_id FROM sessions s
        WHERE s.token = ${token} AND s.expires_at > datetime('now')
      `;
      if (sessions.length === 0) {
        return { ok: false, error: "Session expired." };
      }

      const { user_id } = sessions[0];

      // Check user is owner/admin of the team
      const membership = await sql`
        SELECT role FROM team_members WHERE team_id = ${args.teamId} AND user_id = ${user_id}
      `;
      if (membership.length === 0) {
        return { ok: false, error: "You are not a member of this team." };
      }
      const memberRole = membership[0].role as string;
      if (memberRole !== "owner" && memberRole !== "admin") {
        return { ok: false, error: "Only team owners and admins can invite members." };
      }

      // Find the user by email
      const users = await sql`SELECT id FROM users WHERE email = ${args.email}`;
      if (users.length === 0) {
        return { ok: false, error: "No user found with that email. They need to sign up first." };
      }

      const invitedUserId = users[0].id as string;

      // Check if already a member
      const existing = await sql`
        SELECT id FROM team_members WHERE team_id = ${args.teamId} AND user_id = ${invitedUserId}
      `;
      if (existing.length > 0) {
        return { ok: false, error: "This user is already a member of the team." };
      }

      // Add member
      const memberId = generateId();
      await sql`INSERT INTO team_members (id, team_id, user_id, role) VALUES (${memberId}, ${args.teamId}, ${invitedUserId}, ${args.role || "member"})`;

      return { ok: true };
    } catch (err) {
      console.error("inviteTeamMember error:", err);
      return { ok: false, error: "Failed to invite member." };
    }
  },
);