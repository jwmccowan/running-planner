import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { createAuthClient } from "better-auth/react";

// oauthProviderClient carries an OAuth request (e.g. Claude connecting) through sign-in
export const authClient = createAuthClient({ plugins: [oauthProviderClient()] });
