/** Empty means "same origin", which is how the Docker build serves the web app. */
export const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? '';
