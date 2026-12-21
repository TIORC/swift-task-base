import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

const sb = supabase as any;
const SNOOZE_MS = 10 * 60 * 1000;
const snoozeKey = (id: string) => `equip-snooze-${id}`;

type OverdueLoan = { id: string; equipment_id: string; expected_return_at: string; equipment: { name: string; code: string } | null };

/** Aviso global (em qualquer tela): o tempo de uma retirada do usuário acabou e o item não foi devolvido. */
export function EquipmentOverdueAlert() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const { data: loans } = useQuery({
    queryKey: ["sm-equipment-my-open-loans", user?.id],
    enabled: !!user?.id,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await sb
        .from("sm_equipment_loans")
        .select("id, equipment_id, expected_return_at, equipment:sm_equipment(name, code)")
        .eq("user_id", user!.id)
        .is("returned_at", null)
        .not("expected_return_at", "is", null);
      if (error) return [] as OverdueLoan[];
      return (data ?? []) as OverdueLoan[];
    },
  });

  const overdue = (loans ?? []).find((l) => {
    if (new Date(l.expected_return_at).getTime() > now) return false;
    const snoozedUntil = Number(localStorage.getItem(snoozeKey(l.id)) ?? 0);
    return snoozedUntil < now;
  });

  const giveBack = async () => {
    if (!overdue) return;
    const { error } = await sb.from("sm_equipment_loans").update({ returned_at: new Date().toISOString() }).eq("id", overdue.id);
    if (error) return toast.error(error.message);
    toast.success("Devolução registrada");
    qc.invalidateQueries({ queryKey: ["sm-equipment-my-open-loans"] });
    qc.invalidateQueries({ queryKey: ["sm-equipment"] });
  };

  const stillUsing = () => {
    if (!overdue) return;
    localStorage.setItem(snoozeKey(overdue.id), String(Date.now() + SNOOZE_MS));
    setNow(Date.now());
  };

  return (
    <Dialog open={!!overdue}>
      <DialogContent className="border-green-700/60 bg-green-950 text-white [&>button]:hidden" onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-green-400"><AlertTriangle className="h-5 w-5" /> O tempo acabou!</DialogTitle>
          <DialogDescription className="text-base text-white/80">
            Você ainda está usando <strong>{overdue?.equipment?.name ?? "o equipamento"}</strong>{overdue?.equipment?.code ? ` (${overdue.equipment.code})` : ""}?
            Se não, por favor, devolva!
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button className="bg-red-600 text-white hover:bg-red-700" onClick={stillUsing}>Ainda estou usando</Button>
          <Button className="bg-green-600 text-white hover:bg-green-700" onClick={giveBack}>Devolver agora</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
