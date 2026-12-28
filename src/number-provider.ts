import type { AppEnv, NumberProviderStatus } from "./types";

export const NUMBER_PROVIDER_DISCONNECTED_MESSAGE = "A number provider is not connected.";

export type ProvisionedNumber = {
  e164: string;
  providerNumberId: string;
};

export type SendSmsResult =
  | { ok: true; providerMessageId: string }
  | { ok: false; blocked: true; message: string };

export type NumberProvider = {
  id: string;
  connected: boolean;
  status(): NumberProviderStatus;
  provisionNumber(): Promise<ProvisionedNumber>;
  sendSms(input: { fromE164: string; toE164: string; body: string }): Promise<SendSmsResult>;
};

function secretPresent(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function providerCredentialNamesPresent(env: AppEnv): string[] {
  const names: string[] = [];
  if (secretPresent(env.BULKVS_API_USERNAME)) names.push("BULKVS_API_USERNAME");
  if (secretPresent(env.BULKVS_API_PASSWORD)) names.push("BULKVS_API_PASSWORD");
  if (secretPresent(env.BULKVS_API_KEY)) names.push("BULKVS_API_KEY");
  if (secretPresent(env.LIVEKIT_API_KEY)) names.push("LIVEKIT_API_KEY");
  if (secretPresent(env.LIVEKIT_API_SECRET)) names.push("LIVEKIT_API_SECRET");
  if (secretPresent(env.TWILIO_ACCOUNT_SID)) names.push("TWILIO_ACCOUNT_SID");
  if (secretPresent(env.TWILIO_AUTH_TOKEN)) names.push("TWILIO_AUTH_TOKEN");
  if (secretPresent(env.NUMBER_PROVIDER)) names.push("NUMBER_PROVIDER");
  return names;
}

class DisconnectedNumberProvider implements NumberProvider {
  readonly id = "none";
  readonly connected = false;

  status(): NumberProviderStatus {
    return {
      connected: false,
      providerId: null,
      message: NUMBER_PROVIDER_DISCONNECTED_MESSAGE,
    };
  }

  async provisionNumber(): Promise<ProvisionedNumber> {
    throw new Error(NUMBER_PROVIDER_DISCONNECTED_MESSAGE);
  }

  async sendSms(): Promise<SendSmsResult> {
    return { ok: false, blocked: true, message: NUMBER_PROVIDER_DISCONNECTED_MESSAGE };
  }
}

export function getNumberProvider(_env: AppEnv): NumberProvider {
  // Live carrier adapters stay unimplemented until a provider account exists.
  // Credential presence is not treated as a working SMS backend.
  return new DisconnectedNumberProvider();
}

export function numberProviderStatus(env: AppEnv): NumberProviderStatus {
  return getNumberProvider(env).status();
}
