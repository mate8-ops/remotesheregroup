import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const CUSTOM_PRODUCTS = [
  {
    name: "Reborn Doll — Avery",
    description: "A lifelike reborn doll collectible with auburn hair and a soft blue knit outfit. Request a quote to discuss the final look and details.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Freborn-doll-01.jpg",
  },
  {
    name: "Reborn Doll — Mila",
    description: "A handcrafted reborn doll concept with curly dark hair and sage knit styling. Request a quote before ordering this made-to-order piece.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Freborn-doll-02.jpg",
  },
  {
    name: "Reborn Doll — Ellie",
    description: "A lifelike reborn doll collectible in a light knit outfit with a plush companion. Request a quote to confirm availability and details.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Freborn-doll-03.jpg",
  },
  {
    name: "Reborn Doll — Nora",
    description: "A realistic reborn doll concept with dark hair and a cream knit outfit. Request a quote to discuss custom features and timing.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Freborn-doll-04.jpg",
  },
  {
    name: "Reborn Doll — Rowan",
    description: "A lifelike reborn doll collectible with copper curls and a blue-gray wrap. Request a quote before placing a custom order.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Freborn-doll-05.jpg",
  },
  {
    name: "Reborn Doll — Amara",
    description: "A handcrafted reborn doll concept with dark curls and a soft neutral outfit. Request a quote to discuss the final design.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Freborn-doll-06.jpg",
  },
  {
    name: "Reborn Doll — Emmaline",
    description: "A lifelike vinyl reborn doll with delicate painted detail. Photo: Donna Lee Originals (public domain). Request a quote for a similar piece.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Freborn-doll-emmaline.jpg",
  },
  {
    name: "Reborn Doll — Corbin",
    description: "A realistic sculpted reborn baby doll. Photo: Donna Lee Originals (public domain). Request a quote for a similar custom piece.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Freborn-doll-corbin.jpg",
  },
  {
    name: "Custom Face Mask — Short Dark Hair",
    description: "A lifelike custom face-mask style shown on a display stand. Request a quote to confirm materials, fit, and design details.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Fface-mask-01.jpg",
  },
  {
    name: "Custom Face Mask — Silver Hair",
    description: "A realistic custom face-mask style with a silver-haired look. Request a quote to confirm materials, fit, and design details.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Fface-mask-02.jpg",
  },
  {
    name: "Custom Face Mask — Curly Dark Hair",
    description: "A lifelike custom face-mask style with curly dark hair. Request a quote to confirm materials, fit, and design details.",
    image: "https://chrhfexzzlhpnyeehgeg.supabase.co/storage/v1/object/public/product-images/custom-creations%2Fface-mask-03.jpg",
  },
] as const;

export const addCustomCollection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) throw new Error("Only an admin can add the sample collection.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const names = CUSTOM_PRODUCTS.map((product) => product.name);
    const { data: existing, error: lookupError } = await supabaseAdmin
      .from("products")
      .select("name")
      .in("name", names);
    if (lookupError) throw new Error(lookupError.message);

    const existingNames = new Set((existing ?? []).map((product) => product.name));
    const missing = CUSTOM_PRODUCTS.filter((product) => !existingNames.has(product.name));
    if (missing.length === 0) return { added: 0, alreadyPresent: CUSTOM_PRODUCTS.length };

    const rows = missing.map((product) => ({
      name: product.name,
      description: product.description,
      image: product.image,
      category: "Custom Dolls & Masks",
      price_cents: 0,
      discount_price_cents: null,
      stock: null,
      images: [],
      videos: [],
      url: null,
      created_by: context.userId,
    }));
    const { error: insertError } = await supabaseAdmin.from("products").insert(rows);
    if (insertError) throw new Error(insertError.message);

    return { added: rows.length, alreadyPresent: existingNames.size };
  });