import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { DELIVERY_FEE, getProductGstRate } from "@/lib/cart-math";

function serverSupabase() {
  const url = process.env["SUPABASE_URL"];
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !serviceKey) return null;
  return createClient<Database>(url, serviceKey, { auth: { persistSession: false } });
}

const inputSchema = z.object({
  orderIds: z.array(z.string().uuid()).min(1),
  accessToken: z.string().min(1),
});

/**
 * Recomputes order fees on the server from DB product prices & categories so
 * every checkout charges a single ₹20 delivery fee overall, ₹0 handling fee,
 * and category-accurate Indian GST regardless of legacy DB RPC defaults.
 */
export const reconcileOrderFees = createServerFn({ method: "POST" })
  .validator(inputSchema)
  .handler(async ({ data }) => {
    const supabase = serverSupabase();
    if (!supabase) return { reconciled: false };

    const { data: authData, error: authError } = await supabase.auth.getUser(data.accessToken);
    const userId = authData.user?.id;
    if (authError || !userId) {
      throw new Error("Session expired — please sign in again.");
    }

    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select("id, subtotal, order_items(product_id, line_total)")
      .in("id", data.orderIds)
      .eq("user_id", userId);
    if (ordersError) throw ordersError;
    if (!orders || orders.length === 0) return { reconciled: false };

    const productIds = Array.from(
      new Set(
        orders
          .flatMap((o) => o.order_items ?? [])
          .map((item) => item.product_id)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const categorySlugByProduct = new Map<string, string | null>();
    if (productIds.length > 0) {
      const { data: products, error: prodError } = await supabase
        .from("products")
        .select("id, category:product_categories(slug)")
        .in("id", productIds);
      if (prodError) throw prodError;
      for (const prod of products ?? []) {
        const cat = prod.category as { slug?: string | null } | null;
        categorySlugByProduct.set(prod.id, cat?.slug ?? null);
      }
    }

    const orderedIds = data.orderIds.filter((id) => orders.some((o) => o.id === id));
    for (let index = 0; index < orderedIds.length; index++) {
      const orderId = orderedIds[index];
      const order = orders.find((o) => o.id === orderId);
      if (!order) continue;

      const items = order.order_items ?? [];
      const subtotal =
        Math.round(items.reduce((sum, item) => sum + Number(item.line_total), 0) * 100) / 100 ||
        Number(order.subtotal);
      const rawTaxes = items.reduce((sum, item) => {
        const slug = item.product_id ? categorySlugByProduct.get(item.product_id) : null;
        return sum + Number(item.line_total) * getProductGstRate(slug);
      }, 0);
      const taxes = Math.round(rawTaxes * 100) / 100;
      const deliveryFee = index === 0 && subtotal > 0 ? DELIVERY_FEE : 0;
      const codFee = 0;
      const total = Math.round((subtotal + deliveryFee + taxes) * 100) / 100;

      const { error: updateOrderError } = await supabase
        .from("orders")
        .update({
          subtotal,
          delivery_fee: deliveryFee,
          taxes,
          cod_fee: codFee,
          total,
        })
        .eq("id", order.id)
        .eq("user_id", userId);
      if (updateOrderError) throw updateOrderError;

      const { error: updatePaymentError } = await supabase
        .from("payments")
        .update({ amount: total })
        .eq("order_id", order.id)
        .eq("user_id", userId);
      if (updatePaymentError) throw updatePaymentError;
    }

    return { reconciled: true };
  });

const riderContactsInput = z.object({
  orderIds: z.array(z.string().uuid()).min(1).max(50),
  accessToken: z.string().min(1),
});

export type RiderCustomerContact = {
  contactName: string | null;
  contactPhone: string | null;
};

/**
 * Returns customer name and phone number for orders accepted by the signed-in
 * rider, bypassing restrictive customer-only RLS on addresses/profiles safely.
 */
export const getRiderCustomerContacts = createServerFn({ method: "POST" })
  .validator(riderContactsInput)
  .handler(async ({ data }): Promise<Record<string, RiderCustomerContact>> => {
    const supabase = serverSupabase();
    if (!supabase) return {};

    const { data: authData, error: authError } = await supabase.auth.getUser(data.accessToken);
    const userId = authData.user?.id;
    if (authError || !userId) return {};

    const { data: rider } = await supabase
      .from("riders")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    if (!rider) return {};

    const { data: assignments } = await supabase
      .from("delivery_assignments")
      .select("order_id")
      .eq("rider_id", rider.id)
      .in("order_id", data.orderIds)
      .not("accepted_at", "is", null);

    const allowedOrderIds = (assignments ?? [])
      .map((a) => a.order_id)
      .filter((id): id is string => Boolean(id));
    if (allowedOrderIds.length === 0) return {};

    const { data: orders } = await supabase
      .from("orders")
      .select("id, address_id, user_id")
      .in("id", allowedOrderIds);
    if (!orders || orders.length === 0) return {};

    const addressIds = Array.from(
      new Set(orders.map((o) => o.address_id).filter((id): id is string => Boolean(id))),
    );
    const userIds = Array.from(
      new Set(orders.map((o) => o.user_id).filter((id): id is string => Boolean(id))),
    );

    const [{ data: addresses }, { data: profiles }] = await Promise.all([
      addressIds.length > 0
        ? supabase.from("addresses").select("id, contact_name, contact_phone").in("id", addressIds)
        : Promise.resolve({ data: [] }),
      userIds.length > 0
        ? supabase.from("profiles").select("id, full_name, phone").in("id", userIds)
        : Promise.resolve({ data: [] }),
    ]);

    const addrMap = new Map((addresses ?? []).map((a) => [a.id, a]));
    const profMap = new Map((profiles ?? []).map((p) => [p.id, p]));

    const result: Record<string, RiderCustomerContact> = {};
    for (const order of orders) {
      const addr = order.address_id ? addrMap.get(order.address_id) : undefined;
      const prof = order.user_id ? profMap.get(order.user_id) : undefined;
      const contactName = addr?.contact_name ?? prof?.full_name ?? null;
      const contactPhone = addr?.contact_phone || prof?.phone || null;
      result[order.id] = { contactName, contactPhone };
    }
    return result;
  });
