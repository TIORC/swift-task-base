import { Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SIDEBAR_STYLES, useSidebarStyle, type SidebarStyleId } from "@/hooks/useSidebarStyle";

export function SidebarStyleMenu() {
  const { style, setStyle } = useSidebarStyle();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" title="Estilo da sidebar" aria-label="Estilo da sidebar">
          <Palette className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-xs">Estilo da sidebar</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={style} onValueChange={(v) => setStyle(v as SidebarStyleId)}>
          {SIDEBAR_STYLES.map((s) => (
            <DropdownMenuRadioItem key={s.id} value={s.id} className="items-start">
              <div>
                <p className="text-sm">{s.label}</p>
                <p className="text-xs text-muted-foreground">{s.description}</p>
              </div>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
