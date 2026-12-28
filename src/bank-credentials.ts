const USERNAME_ALPHABET = "abcdefghijkmnopqrstuvwxyz";
const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function randomFrom(alphabet: string, length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

export function generateBankCredentials(institutionId: string): { username: string; password: string } {
  const prefix = institutionId.replace(/[^a-z]/g, "").slice(0, 2) || "bk";
  return {
    username: `${prefix}.${randomFrom(USERNAME_ALPHABET, 6)}${randomFrom("23456789", 2)}`,
    password: randomFrom(PASSWORD_ALPHABET, 14),
  };
}

export function validBankUsername(username: string): boolean {
  return /^[A-Za-z0-9._-]{3,32}$/.test(username);
}

export function validBankPassword(password: string): boolean {
  return password.length >= 10 && password.length <= 64;
}
