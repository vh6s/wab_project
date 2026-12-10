import { Outlet, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/venues')({
  component: VenuesLayout,
})

function VenuesLayout() {
  return <Outlet />
}
