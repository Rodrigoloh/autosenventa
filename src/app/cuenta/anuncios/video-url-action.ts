"use server";

import { z } from "zod";
import { getSignedListingVideo } from "@/lib/listing-video";

export async function getListingVideoUrlAction(listingId: string) {
  return getSignedListingVideo(z.uuid().parse(listingId));
}
