import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { authorizeChange, listingInclude, type Actor } from './bazaar.service.js';

export const MAX_IMAGE_BYTES = 70000;

const IMAGE_DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

type ListingWithRelations = Prisma.BazaarListingGetPayload<{ include: typeof listingInclude }>;

export type ImageResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: 400 | 403 | 404 | 413; error: string };

export interface StoredImage {
  mimeType: string;
  data: Uint8Array;
}

function hasValidSignature(mimeType: string, bytes: Uint8Array): boolean {
  const startsWith = (signature: number[], offset = 0): boolean =>
    signature.every((value, index) => bytes[offset + index] === value);

  switch (mimeType) {
    case 'image/jpeg':
      return startsWith([0xff, 0xd8, 0xff]);
    case 'image/png':
      return startsWith([0x89, 0x50, 0x4e, 0x47]);
    case 'image/webp':
      return startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8);
    default:
      return false;
  }
}

export async function saveListingImage(
  listingId: string,
  actor: Actor,
  imageData: string
): Promise<ImageResult<ListingWithRelations>> {
  const access = await authorizeChange(listingId, actor, false);
  if (!access.ok) {
    return access;
  }

  const match = IMAGE_DATA_URL.exec(imageData);
  const mimeType = match?.[1];
  const encoded = match?.[2];
  if (!mimeType || !encoded) {
    return { ok: false, status: 400, error: 'Unsupported image format.' };
  }

  const bytes = Uint8Array.from(Buffer.from(encoded, 'base64'));
  if (bytes.length > MAX_IMAGE_BYTES) {
    return { ok: false, status: 413, error: 'Image is too large.' };
  }
  if (!hasValidSignature(mimeType, bytes)) {
    return { ok: false, status: 400, error: 'Unsupported image format.' };
  }

  const [, listing] = await prisma.$transaction([
    prisma.bazaarListingImage.upsert({
      where: { listingId },
      create: { listingId, mimeType, data: bytes },
      update: { mimeType, data: bytes },
    }),
    prisma.bazaarListing.update({
      where: { id: listingId },
      data: { hasImage: true },
      include: listingInclude,
    }),
  ]);

  return { ok: true, value: listing };
}

export async function removeListingImage(
  listingId: string,
  actor: Actor
): Promise<ImageResult<ListingWithRelations>> {
  const access = await authorizeChange(listingId, actor, false);
  if (!access.ok) {
    return access;
  }

  const [, listing] = await prisma.$transaction([
    prisma.bazaarListingImage.deleteMany({ where: { listingId } }),
    prisma.bazaarListing.update({
      where: { id: listingId },
      data: { hasImage: false },
      include: listingInclude,
    }),
  ]);

  return { ok: true, value: listing };
}

export function findListingImage(listingId: string): Promise<StoredImage | null> {
  return prisma.bazaarListingImage.findUnique({
    where: { listingId },
    select: { mimeType: true, data: true },
  });
}