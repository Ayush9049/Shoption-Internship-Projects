export function getBackendBaseUrl(): string {
  const envUrl =
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL;
  return envUrl ? envUrl.replace(/\/$/, "") : "http://localhost:8000";
}

export async function proxyToBackend(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  const primaryBase = getBackendBaseUrl();
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = `${primaryBase}${path}`;

  try {
    return await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(options.headers || {}),
      },
    });
  } catch (err: any) {
    // Windows fallback: if localhost failed, try 127.0.0.1 or vice versa
    const alternateBase = primaryBase.includes("localhost")
      ? primaryBase.replace("localhost", "127.0.0.1")
      : primaryBase.includes("127.0.0.1")
      ? primaryBase.replace("127.0.0.1", "localhost")
      : null;

    if (alternateBase) {
      const altUrl = `${alternateBase}${path}`;
      return await fetch(altUrl, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(options.headers || {}),
        },
      });
    }
    throw err;
  }
}
