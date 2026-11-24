import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'
import { api, ApiError } from '../lib/api'
import { initKeycloak, keycloak } from '../lib/keycloak'
import type { User } from '../types/api'

interface AuthContextType {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  authError: string | null
  login: (redirectUri?: string) => Promise<void>
  register: (redirectUri?: string) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function getDefaultRedirectUri(customUri?: string): string {
  if (customUri) return customUri
  const path = window.location.pathname
  if (path === '/login' || path === '/register') {
    return `${window.location.origin}/`
  }
  return window.location.href
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [authError, setAuthError] = useState<string | null>(null)

  const syncUserProfile = useCallback(async () => {
    const activeToken = keycloak.token || api.getToken()
    if (!activeToken) {
      api.setToken(null)
      setToken(null)
      setUser(null)
      return
    }

    api.setToken(activeToken)
    setToken(activeToken)

    try {
      const data = await api.get<{ user: User }>('/auth/me')
      setUser(data.user)
      setAuthError(null)
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setAuthError('Váš účet byl pozastaven administrátorem.')
      } else {
        setAuthError('Nepodařilo se načíst uživatelský profil.')
      }
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        api.setToken(null)
        setToken(null)
        setUser(null)
      }
    }
  }, [])

  const refreshUser = useCallback(async () => {
    if (keycloak.authenticated) {
      try {
        await keycloak.updateToken(60)
      } catch {
        // Ignore refresh error here; /auth/me handles unauthorized state
      }
    }
    await syncUserProfile()
  }, [syncUserProfile])

  useEffect(() => {
    let isMounted = true

    api.setTokenRefresher(async () => {
      if (!keycloak.authenticated) {
        return api.getToken()
      }
      try {
        await keycloak.updateToken(30)
        if (keycloak.token) {
          api.setToken(keycloak.token)
          if (isMounted) {
            setToken(keycloak.token)
          }
          return keycloak.token
        }
      } catch {
        if (isMounted) {
          api.setToken(null)
          setToken(null)
          setUser(null)
        }
        return null
      }
      return keycloak.token ?? null
    })

    keycloak.onTokenExpired = () => {
      keycloak
        .updateToken(60)
        .then((refreshed) => {
          if (refreshed && keycloak.token && isMounted) {
            api.setToken(keycloak.token)
            setToken(keycloak.token)
          }
        })
        .catch(() => {
          if (isMounted) {
            api.setToken(null)
            setToken(null)
            setUser(null)
          }
        })
    }

    keycloak.onAuthRefreshSuccess = () => {
      if (keycloak.token && isMounted) {
        api.setToken(keycloak.token)
        setToken(keycloak.token)
      }
    }

    keycloak.onAuthLogout = () => {
      if (isMounted) {
        api.setToken(null)
        setToken(null)
        setUser(null)
      }
    }

    initKeycloak()
      .then(async (authenticated) => {
        if (!isMounted) return

        if (authenticated && keycloak.token) {
          await syncUserProfile()
        } else {
          api.setToken(null)
          setToken(null)
          setUser(null)
        }
      })
      .catch(() => {
        if (isMounted) {
          api.setToken(null)
          setToken(null)
          setUser(null)
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false)
        }
      })

    const refreshInterval = window.setInterval(() => {
      if (keycloak.authenticated) {
        keycloak
          .updateToken(60)
          .then((refreshed) => {
            if (refreshed && keycloak.token && isMounted) {
              api.setToken(keycloak.token)
              setToken(keycloak.token)
            }
          })
          .catch(() => {
            // Token refresh will prompt re-login on next protected request
          })
      }
    }, 30000)

    return () => {
      isMounted = false
      api.setTokenRefresher(null)
      window.clearInterval(refreshInterval)
    }
  }, [syncUserProfile])

  const login = useCallback(async (redirectUri?: string) => {
    setAuthError(null)
    await keycloak.login({
      redirectUri: getDefaultRedirectUri(redirectUri),
    })
  }, [])

  const register = useCallback(async (redirectUri?: string) => {
    setAuthError(null)
    await keycloak.register({
      redirectUri: getDefaultRedirectUri(redirectUri),
    })
  }, [])

  const logout = useCallback(() => {
    api.setToken(null)
    setToken(null)
    setUser(null)
    setAuthError(null)
    void keycloak.logout({
      redirectUri: `${window.location.origin}/`,
    })
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        authError,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
