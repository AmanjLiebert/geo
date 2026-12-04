export function firebaseAuthMessage(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error
    ? error.code
    : undefined;
  switch (code) {
    case "auth/popup-closed-by-user":
      return "The Google sign-in window was closed. Try again when you’re ready.";
    case "auth/popup-blocked":
      return "Allow pop-ups for this site, then try signing in again.";
    case "auth/too-many-requests":
      return "Too many attempts were made. Wait a moment before trying again.";
    case "auth/network-request-failed":
      return "Check your internet connection, then try again.";
    case "auth/invalid-verification-code":
      return "That code didn’t work. Check the current code and try again.";
    case "auth/code-expired":
    case "auth/session-expired":
      return "That code or challenge expired. Request another code or start sign-in again.";
    default:
      return "Google sign-in is temporarily unavailable. Please try again.";
  }
}
