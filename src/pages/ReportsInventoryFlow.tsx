import { ArrowLeftRight } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { InventoryFlowReport } from "@/components/reports/InventoryFlowReport";

// Menu Relatórios > Entradas/Saídas: compras do período, itens em uso, estoque disponível e ativos do almoxarifado.
export default function ReportsInventoryFlow() {
  return (
    <div className="space-y-6 w-full max-w-none">
      <PageHeader
        title="Entradas/Saídas"
        description="Compras, itens em uso, estoque disponível e ativos do almoxarifado"
        icon={<ArrowLeftRight className="h-5 w-5" />}
      />
      <InventoryFlowReport />
    </div>
  );
}
