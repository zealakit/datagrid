export type OrderStatus = "pending" | "processing" | "shipped" | "delivered" | "cancelled";

export type OrderRow = {
  readonly id: string;
  readonly orderCode: string;
  readonly customer: string;
  readonly region: string;
  readonly status: OrderStatus;
  readonly itemsCount: number;
  readonly unitPrice: number;
  readonly orderDate: string;
  readonly express: boolean;
  readonly notes: string;
};

const CUSTOMERS = [
  "Nguyễn Minh Anh",
  "Trần Hoàng Nam",
  "Lê Thảo Vy",
  "Phạm Quốc Bảo",
  "Ada Lovelace",
  "Grace Hopper",
  "Alan Turing",
  "Margaret Hamilton",
  "Đặng Khánh Linh",
  "Vũ Đức Thịnh",
] as const;

const REGIONS = ["APAC-VN", "APAC-SG", "NA-West", "NA-East", "EU-Central"] as const;
const STATUSES: readonly OrderStatus[] = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];
const NOTES = [
  "Standard fulfillment",
  "Giao giờ hành chính",
  "Fragile — handle with care",
  "Priority enterprise SLA",
  "Confirm address before dispatch",
] as const;

/**
 * Generates a deterministic list of realistic orders for demonstrating
 * sorting, filtering, pagination, editing, and >1,000-row virtualization.
 */
export function createOrders(count: number): readonly OrderRow[] {
  const rows: OrderRow[] = [];

  for (let index = 0; index < count; index += 1) {
    const id = `ORD-${String(1001 + index)}`;
    const customer = CUSTOMERS[index % CUSTOMERS.length] ?? "Ada Lovelace";
    const region = REGIONS[(index * 3) % REGIONS.length] ?? "APAC-VN";
    const status = STATUSES[(index * 7) % STATUSES.length] ?? "pending";
    const itemsCount = ((index * 5) % 24) + 1;
    const unitPrice = Math.round((18 + ((index * 13) % 180)) * 100) / 100;
    const day = String((index % 28) + 1).padStart(2, "0");
    const month = String(((index * 2) % 12) + 1).padStart(2, "0");

    rows.push({
      id,
      orderCode: id,
      customer,
      region,
      status,
      itemsCount,
      unitPrice,
      orderDate: `2026-${month}-${day}`,
      express: index % 3 === 0,
      notes: NOTES[index % NOTES.length] ?? "Standard fulfillment",
    });
  }

  return rows;
}
