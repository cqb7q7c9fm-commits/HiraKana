// Validation values shared by the auth API routes and the React forms. Kept free of zod so the forms
// (client bundle) can import them without pulling the schemas in.
export const MIN_PASSWORD_LENGTH = 6;
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MAX_BYTES = 72; // bcrypt / gotrue limit, in bytes (not characters)
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
