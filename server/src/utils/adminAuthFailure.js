// Google-library errors can contain an entire JWT. Never log the raw error/message.
export function adminAuthFailure(error) {
  const message = typeof error?.message === 'string' ? error.message : '';
  if (/Failed to retrieve verification certificates/i.test(message) ||
      /^(ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|UND_ERR_CONNECT_TIMEOUT)$/.test(String(error?.code || ''))) {
    return { status: 503, code: 'GOOGLE_KEYS_UNAVAILABLE', error: 'The server could not reach Google to verify your sign-in. Please retry. If it continues, check the API service’s outbound internet access.' };
  }
  if (/Wrong recipient|audience/i.test(message)) {
    return { status: 503, code: 'GOOGLE_CLIENT_MISMATCH', error: 'Google sign-in configuration mismatch. The admin website and API must use the same OAuth client ID. Rebuild the admin website after correcting it.' };
  }
  if (/Token used too late/i.test(message)) {
    return { status: 401, code: 'GOOGLE_TOKEN_EXPIRED', error: 'Your Google sign-in has expired. Please sign in again.' };
  }
  if (/Token used too early/i.test(message)) {
    return { status: 401, code: 'GOOGLE_TOKEN_NOT_YET_VALID', error: 'Google sign-in could not be verified because of a time mismatch. Please retry and check the server clock if it continues.' };
  }
  if (/No pem found for envelope/i.test(message)) {
    return { status: 401, code: 'GOOGLE_SIGNING_KEY_UNKNOWN', error: 'Google’s signing key could not be matched. Please sign in again.' };
  }
  return { status: 401, code: 'GOOGLE_TOKEN_INVALID', error: 'Google sign-in could not be verified. Please sign in again.' };
}
