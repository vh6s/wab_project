export class ApiError extends Error {
  status: number
  details?: Array<{ field: string; message: string }>

  constructor(message: string, status: number, details?: Array<{ field: string; message: string }>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

class ApiClient {
  private baseUrl: string
  private tokenKey = 'deskoverz_token'
  private tokenRefresher: (() => Promise<string | null>) | null = null

  constructor(baseUrl = '/api') {
    this.baseUrl = baseUrl
  }

  setTokenRefresher(refresher: (() => Promise<string | null>) | null): void {
    this.tokenRefresher = refresher
  }

  getToken(): string | null {
    if (typeof window === 'undefined') return null
    return localStorage.getItem(this.tokenKey)
  }

  setToken(token: string | null): void {
    if (typeof window === 'undefined') return
    if (token) {
      localStorage.setItem(this.tokenKey, token)
    } else {
      localStorage.removeItem(this.tokenKey)
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers as Record<string, string>),
    }

    const token = this.tokenRefresher ? await this.tokenRefresher() : this.getToken()
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const response = await fetch(url, {
      ...options,
      headers,
    })

    if (!response.ok) {
      let errorMessage = `Požadavek selhal s kódem ${response.status}`
      let errorDetails: Array<{ field: string; message: string }> | undefined

      try {
        const errorJson = await response.json()
        if (errorJson.error) {
          errorMessage = errorJson.error
        }
        if (errorJson.details) {
          errorDetails = errorJson.details
        }
      } catch {
        // Fallback to HTTP status text if not JSON
        errorMessage = response.statusText || errorMessage
      }

      throw new ApiError(errorMessage, response.status, errorDetails)
    }

    // Return empty object for 204 No Content
    if (response.status === 204) {
      return {} as T
    }

    return response.json()
  }

  async get<T>(endpoint: string, queryParams?: Record<string, string | number | boolean | undefined | null>): Promise<T> {
    let url = endpoint
    if (queryParams) {
      const searchParams = new URLSearchParams()
      for (const [key, val] of Object.entries(queryParams)) {
        if (val !== undefined && val !== null && val !== '') {
          searchParams.append(key, String(val))
        }
      }
      const qs = searchParams.toString()
      if (qs) {
        url += (url.includes('?') ? '&' : '?') + qs
      }
    }
    return this.request<T>(url, { method: 'GET' })
  }

  async post<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  async put<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  async patch<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' })
  }
}

export const api = new ApiClient()

