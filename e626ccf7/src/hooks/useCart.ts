import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import type { CartLine, ProductStoreSummary } from "@/types";
import { summarise } from "@/lib/cart-math";
import { isStoreOpen } from "@/lib/stores";

async function ensureCart(userId: string): Promise<string> {
  const { data, error } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (data) return data.id;
  const created = await supabase.from("carts").insert({ user_id: userId }).select("id").single();
  if (created.error) throw created.error;
  return created.data.id;
}

export function useCart() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: ["cart", userId],
    enabled: !!userId,
    queryFn: async (): Promise<CartLine[]> => {
      const cartId = await ensureCart(userId!);
      const { data, error } = await supabase
        .from("cart_items")
        .select("*, product:products(*, category:product_categories(id, name, slug))")
        .eq("cart_id", cartId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as CartLine[];
    },
  });

  const lines = query.data ?? [];
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["cart", userId] });

  const addItem = useMutation({
    mutationFn: async ({ productId, quantity = 1 }: { productId: string; quantity?: number }) => {
      if (!userId) throw new Error("Pehle login karo, phir items cart me add karo");
      const { data: prod, error: prodError } = await supabase
        .from("products")
        .select(
          "id, is_live, stock, store:stores(id, name, slug, is_online, is_live, opening_time, closing_time, open_days)",
        )
        .eq("id", productId)
        .maybeSingle();
      if (prodError) throw prodError;
      const store = (prod as { store?: ProductStoreSummary | null } | null)?.store ?? null;
      if (!prod?.is_live || !isStoreOpen(store)) {
        void queryClient.invalidateQueries({ queryKey: ["stores"] });
        void queryClient.invalidateQueries({ queryKey: ["store"] });
        void queryClient.invalidateQueries({ queryKey: ["products"] });
        throw new Error("This store is currently closed");
      }
      const cartId = await ensureCart(userId);
      const existing = lines.find((line) => line.product_id === productId);
      if (existing) {
        const { error } = await supabase
          .from("cart_items")
          .update({ quantity: existing.quantity + quantity })
          .eq("id", existing.id);
        if (error) throw error;
        return;
      }
      const { error } = await supabase
        .from("cart_items")
        .insert({ cart_id: cartId, product_id: productId, quantity });
      if (error) throw error;
    },
    onSuccess: () => {
      void invalidate();
      toast.success("Added to cart");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const setQuantity = useMutation({
    mutationFn: async ({ itemId, quantity }: { itemId: string; quantity: number }) => {
      if (quantity <= 0) {
        const { error } = await supabase.from("cart_items").delete().eq("id", itemId);
        if (error) throw error;
        return;
      }
      const { error } = await supabase.from("cart_items").update({ quantity }).eq("id", itemId);
      if (error) throw error;
    },
    onSuccess: () => void invalidate(),
    onError: (error: Error) => toast.error(error.message),
  });

  const removeItem = useMutation({
    mutationFn: async (itemId: string) => {
      const { error } = await supabase.from("cart_items").delete().eq("id", itemId);
      if (error) throw error;
    },
    onSuccess: () => {
      void invalidate();
      toast.success("Item removed");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const clearCart = useMutation({
    mutationFn: async () => {
      const cartId = await ensureCart(userId!);
      const { error } = await supabase.from("cart_items").delete().eq("cart_id", cartId);
      if (error) throw error;
    },
    onSuccess: () => void invalidate(),
  });

  return {
    lines,
    isLoading: query.isLoading,
    bill: summarise(lines),
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    addItem,
    setQuantity,
    removeItem,
    clearCart,
  };
}
