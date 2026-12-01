import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { DatabaseBackup, Download, Loader2, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/useAuth";
import {
  createSystemBackup,
  downloadSystemBackup,
  formatBytes,
  isBackupOwner,
  listSystemBackups,
  type SystemBackup,
} from "@/lib/system-backup";

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default function SystemBackupPage() {
  const { user } = useAuth();
  const allowed = isBackupOwner(user?.email);
  const queryClient = useQueryClient();
  const [label, setLabel] = useState("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const { data: backups = [], isLoading, error } = useQuery({
    queryKey: ["system-backups"],
    queryFn: listSystemBackups,
    enabled: allowed,
  });

  const createMutation = useMutation({
    mutationFn: () => createSystemBackup(label),
    onSuccess: (backup) => {
      if (backup.status === "concluido") {
        toast.success(`Backup gerado: ${backup.row_count.toLocaleString("pt-BR")} registros em ${backup.table_count} tabelas`);
      }
      setLabel("");
      queryClient.invalidateQueries({ queryKey: ["system-backups"] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
      queryClient.invalidateQueries({ queryKey: ["system-backups"] });
    },
  });

  const handleDownload = async (backup: SystemBackup) => {
    setDownloadingId(backup.id);
    try {
      await downloadSystemBackup(backup);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível baixar o backup.");
    } finally {
      setDownloadingId(null);
    }
  };

  if (!allowed) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <Card className="w-full max-w-md p-6 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-destructive" />
          <h1 className="mt-3 text-lg font-semibold text-foreground">Acesso restrito</h1>
          <p className="mt-2 text-sm text-muted-foreground">Esta área é exclusiva do responsável pelo sistema.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Backup"
        description="Cópia completa de todos os dados cadastrados no sistema"
        icon={<DatabaseBackup className="h-5 w-5 text-red-600 dark:text-red-400" />}
      />

      <Card className="p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Gerar novo backup</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Inclui todas as tabelas do banco (usuários, chamados, automações, relatórios, almoxarifado e demais) e as
            contas de usuário, sem senhas. Anexos guardados como arquivo (Storage) não entram no arquivo; apenas os
            registros deles. Ao terminar, o arquivo fica disponível para download no histórico abaixo.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Descrição opcional (ex.: antes da atualização)"
            maxLength={60}
            className="sm:max-w-sm"
            disabled={createMutation.isPending}
          />
          <Button
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending}
            className="bg-red-600 text-white hover:bg-red-700"
          >
            {createMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Gerando backup...
              </>
            ) : (
              <>
                <DatabaseBackup className="mr-2 h-4 w-4" />
                Gerar backup agora
              </>
            )}
          </Button>
        </div>
        {createMutation.isPending && (
          <p className="text-xs text-muted-foreground">
            Isso pode levar alguns minutos conforme o volume de dados. Não feche esta tela.
          </p>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-foreground">Histórico de backups</h2>
          <p className="text-xs text-muted-foreground">{backups.length} registro(s)</p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <p className="px-5 py-8 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Não foi possível carregar o histórico."}
          </p>
        ) : backups.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nenhum backup gerado ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Gerado por</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Tabelas</TableHead>
                  <TableHead className="text-right">Registros</TableHead>
                  <TableHead className="text-right">Usuários</TableHead>
                  <TableHead className="text-right">Tamanho</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {backups.map((backup) => {
                  const ok = backup.status === "concluido";
                  return (
                    <TableRow key={backup.id}>
                      <TableCell className="whitespace-nowrap">
                        {dateFormatter.format(new Date(backup.created_at))}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{backup.created_by_email ?? "—"}</TableCell>
                      <TableCell className="max-w-[220px] truncate" title={backup.label ?? undefined}>
                        {backup.label || "—"}
                      </TableCell>
                      <TableCell className="text-right">{ok ? backup.table_count : "—"}</TableCell>
                      <TableCell className="text-right">{ok ? backup.row_count.toLocaleString("pt-BR") : "—"}</TableCell>
                      <TableCell className="text-right">{ok ? backup.auth_user_count : "—"}</TableCell>
                      <TableCell className="text-right whitespace-nowrap">{ok ? formatBytes(backup.file_size_bytes) : "—"}</TableCell>
                      <TableCell>
                        {ok ? (
                          <Badge variant="outline" className="border-emerald-600/40 text-emerald-700 dark:text-emerald-400">
                            Concluído
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="border-destructive/40 text-destructive"
                            title={backup.error_message ?? undefined}
                          >
                            Erro
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {ok ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownload(backup)}
                            disabled={downloadingId === backup.id}
                          >
                            {downloadingId === backup.id ? (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <Download className="mr-2 h-4 w-4" />
                            )}
                            Baixar
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground" title={backup.error_message ?? undefined}>
                            Indisponível
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
