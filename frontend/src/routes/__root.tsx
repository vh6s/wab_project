import { Outlet, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { AuthProvider } from '../context/AuthContext'
import { PwaProvider } from '../context/PwaContext'
import { Navbar } from '../components/Navbar'
import { Footer } from '../components/Footer'
import { MobileBottomNav } from '../components/MobileBottomNav'
import { PwaStatusBar } from '../components/pwa/PwaStatusBar'
import '../styles.css'

export const Route = createRootRoute({
  component: RootComponent,
})

function RootComponent() {
  return (
    <AuthProvider>
      <PwaProvider>
        <div className="flex min-h-dvh flex-col overflow-x-clip bg-slate-950 text-slate-100 antialiased selection:bg-amber-400 selection:text-slate-950">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-amber-400 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-950"
          >
            Přeskočit na hlavní obsah
          </a>

          <Navbar />
          <PwaStatusBar />

          <main id="main-content" className="flex-1">
            <Outlet />
          </main>

          <Footer />
          <MobileBottomNav />

          {import.meta.env.DEV && (
            <div className="hidden lg:block">
              <TanStackDevtools
                config={{
                  position: 'bottom-right',
                }}
                plugins={[
                  {
                    name: 'TanStack Router',
                    render: <TanStackRouterDevtoolsPanel />,
                  },
                ]}
              />
            </div>
          )}
        </div>
      </PwaProvider>
    </AuthProvider>
  )
}
