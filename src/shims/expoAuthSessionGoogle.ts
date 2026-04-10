/**
 * Metro on Windows often fails to resolve expo-auth-session's `providers/google.js`
 * re-export (`../build/providers/Google` with no extension). Re-export the built
 * module via an explicit `.js` path from the project root.
 */
export * from '../../node_modules/expo-auth-session/build/providers/Google.js';
