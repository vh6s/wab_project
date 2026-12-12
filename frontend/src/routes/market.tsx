import { createFileRoute, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/market')({
  component: MarketLayout,
})

function MarketLayout() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Outlet />
    </section>
  )
}