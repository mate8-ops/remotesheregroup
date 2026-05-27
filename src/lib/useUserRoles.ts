import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export type AppRole = "admin" | "seller" | "user";

/** Returns the current user's roles (cached client-side). RLS allows users
 *  to see their own role rows. */
export function useUserRoles(): { roles: AppRole[]; loading: boolean } {
  const { user } = useAuth();
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    if (!user) { setRoles([]); setLoading(false); return; }
    setLoading(true);
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .then(({ data }) => {
        if (cancelled) return;
        setRoles(((data ?? []).map((r: any) => r.role)) as AppRole[]);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [user]);

  return { roles, loading };
}

export function useIsSeller() {
  const { roles, loading } = useUserRoles();
  // Only users explicitly approved with the "seller" role — admins do not auto-qualify.
  return { isSeller: roles.includes("seller"), loading };
}

export function useIsAdmin() {
  const { roles, loading } = useUserRoles();
  return { isAdmin: roles.includes("admin"), loading };
}
