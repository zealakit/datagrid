export type OrderStatus = "Pending" | "Packed" | "Shipped";

export type Order = {
  id: number;
  product: string;
  status: OrderStatus;
};

export const orderStatuses: readonly OrderStatus[] = ["Pending", "Packed", "Shipped"];

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && orderStatuses.includes(value as OrderStatus);
}
