const API_BASE_URL = "http://172.20.224.1:8080/api";

let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getRefreshToken(): string | null {
  return localStorage.getItem("refresh_token");
}

export function setRefreshToken(token: string | null) {
  if (token) {
    localStorage.setItem("refresh_token", token);
  } else {
    localStorage.removeItem("refresh_token");
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

// Global fetch wrapper with auto refresh rotation
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const token = getAccessToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const config: RequestInit = {
    ...options,
    headers,
  };

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, config);
  } catch (err) {
    throw new ApiError(500, "Network error. Make sure the server is running.");
  }

  if (response.status === 401) {
    // Attempt token refresh
    const rToken = getRefreshToken();
    if (rToken) {
      try {
        const refreshResp = await fetch(`${API_BASE_URL}/v1/auth/refresh`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ refresh_token: rToken }),
        });

        if (refreshResp.ok) {
          const data = await refreshResp.json();
          setAccessToken(data.access_token);
          setRefreshToken(data.refresh_token);

          // Retry original request with new token
          headers.set("Authorization", `Bearer ${data.access_token}`);
          const retryResp = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers,
          });

          if (!retryResp.ok) {
            const errData = await retryResp.json().catch(() => ({}));
            throw new ApiError(
              retryResp.status,
              errData.error || "Request failed after token refresh",
            );
          }
          return retryResp.json() as Promise<T>;
        }
      } catch (err) {
        console.error("Token refresh failed:", err);
        setAccessToken(null);
        setRefreshToken(null);
        window.dispatchEvent(new Event("api-unauthorized"));
        throw new ApiError(401, "Session expired. Please sign in again.");
      }
    }

    setAccessToken(null);
    setRefreshToken(null);
    window.dispatchEvent(new Event("api-unauthorized"));
    throw new ApiError(401, "Unauthorized");
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new ApiError(response.status, errData.error || "API Request failed");
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

// API Structures
export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface ApiTag {
  id: string;
  user_id: string;
  label: string;
  color: number;
  created_at: string;
}

export interface ApiTodo {
  id: string;
  user_id: string;
  tag_id?: string;
  text: string;
  due_time?: string;
  priority?: string;
  is_completed: boolean;
  created_at: string;
}

export interface ApiUser {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  created_at: string;
}
