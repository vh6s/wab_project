import type { BazaarListing } from '../../types/bazaar'
import { ListingFormModal } from './ListingFormModal'

interface CreateListingModalProps {
  onClose: () => void
  onCreated: (listing: BazaarListing) => void
}

export function CreateListingModal({ onClose, onCreated }: CreateListingModalProps) {
  return <ListingFormModal listing={null} onClose={onClose} onSaved={onCreated} />
}