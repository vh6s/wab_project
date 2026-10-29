import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'
import { api, ApiError } from '../lib/api'
import type { User, AuthResponse } from '../types/api'

interface AuthContextType {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, username: string, password: string, role?: string) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(() => api.getToken())
  const [isLoading, setIsLoading] = useState<boolean>(true)

  const refreshUser = useCallback(async () => {
    const currentToken = api.getToken()
    if (!currentToken) {
      setUser(null)
      setIsLoading(false)
      return
    }

    try {
      const data = await api.get<{ user: User }>('/auth/me')
      setUser(data.user)
    } catch (err) {
      // If token expired or invalid, clear it
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        api.setToken(null)
        setToken(null)
        setUser(null)
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshUser()
  }, [refreshUser])

  const login = async (email: string, password: string) => {
    const data = await api.post<AuthResponse>('/auth/login', { email, password })
    api.setToken(data.token)
    setToken(data.token)
    setUser(data.user)
  }

  const register = async (email: string, username: string, password: string, role = 'USER') => {
    const data = await api.post<AuthResponse>('/auth/register', {
      email,
      username,
      password,
      role,
    })
    api.setToken(data.token)
    setToken(data.token)
    setUser(data.user)
  }

  const logout = () => {
    api.setToken(null)
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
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

