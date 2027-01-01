/** Members who look after events. The rest are plain members. */
export type Staff = "admin" | "event_manager";

/** From a member's role in the database: null for a plain member. */
export const staffOf = (role: string | null | undefined): Staff | null => (role === "admin" || role === "event_manager" ? role : null);
