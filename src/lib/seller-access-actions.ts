import {
  applyToSell, getFoundingSeller, getMySellerAccess, getMySellerInvites, getWeeklyQueue, issueSellerInvites,
  listSellerApplications, redeemSellerInvite, reviewSellerApplication,
} from "@/app/seller-access/actions";
import type { SellerAccessAdapter } from "@/lib/seller-access";

/** BR-24 real. Lo usan el servidor y los formularios del cliente (son acciones de servidor). */
export const sellerActions: SellerAccessAdapter = {
  getMySellerAccess, applyToSell, listSellerApplications,
  reviewSellerApplication: (id, decision, reason = "") => reviewSellerApplication(id, decision, reason),
  getMySellerInvites, issueSellerInvites, redeemSellerInvite, getFoundingSeller, getWeeklyQueue,
};
