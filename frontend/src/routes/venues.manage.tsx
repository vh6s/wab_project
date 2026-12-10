import { Outlet, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/venues/manage')({
  component: ManageVenuesLayout,
})

function ManageVenuesLayout() {
  return <Outlet />
}
