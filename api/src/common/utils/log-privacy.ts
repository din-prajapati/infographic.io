/** Only error classification and HTTP status belong in logs; messages can echo request content. */
export function errorLogFields(error: unknown): { error: string; httpStatus?: number } {
  const value = error as {
    name?: unknown;
    response?: { status?: unknown };
    status?: unknown;
    statusCode?: unknown;
    $metadata?: { httpStatusCode?: unknown };
  } | null | undefined;
  const httpStatus = [value?.response?.status, value?.status, value?.statusCode, value?.$metadata?.httpStatusCode]
    .find((status): status is number => typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599);
  return {
    error: typeof value?.name === 'string' && value.name ? value.name : 'Error',
    ...(httpStatus === undefined ? {} : { httpStatus }),
  };
}

/** Parsing for a log must never change the caller's URL validation or fallback behavior. */
export function imageHost(imageUrl: string): string | undefined {
  try {
    return new URL(imageUrl).hostname || undefined;
  } catch {
    return undefined;
  }
}
