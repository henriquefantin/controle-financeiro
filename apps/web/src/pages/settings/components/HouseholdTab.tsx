import { useState } from 'react';
import {
    ArrowRightLeft,
    Check,
    Copy,
    Crown,
    KeyRound,
    LogOut,
    Pencil,
    Plus,
    Trash2,
    UserMinus,
    Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/contexts/AuthContext';
import {
    useCreateHousehold,
    useCreateHouseholdInvite,
    useHousehold,
    useHouseholdInvites,
    useJoinHousehold,
    useLeaveHousehold,
    useRemoveHouseholdMember,
    useRevokeHouseholdInvite,
    useTransferHouseholdOwnership,
    useUpdateHousehold,
} from '@/hooks/useSettings';
import { formatDateBR, getApiErrorMessage } from '@/lib/format';
import type { HouseholdMember, InviteStatus } from '@/types/household';

const INVITE_STATUS_BADGE: Record<
    InviteStatus,
    { label: string; className: string; }
> = {
    PENDING: {
        label: 'Pendente',
        className: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
    },
    USED: {
        label: 'Utilizado',
        className: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100',
    },
    EXPIRED: {
        label: 'Expirado',
        className: 'bg-muted text-muted-foreground hover:bg-muted',
    },
};

const EXPIRATION_OPTIONS = [
    { value: '24', label: '24 horas (1 dia)' },
    { value: '48', label: '48 horas (2 dias)' },
    { value: '72', label: '72 horas (3 dias)' },
    { value: '168', label: '168 horas (7 dias)' },
];

type ConfirmAction =
    | { type: 'leave'; }
    | { type: 'remove'; member: HouseholdMember; }
    | { type: 'transfer'; member: HouseholdMember; }
    | { type: 'revoke'; inviteId: string; code: string; }
    | null;

export function HouseholdTab() {
    const { user } = useAuth();

    // Estado sem família
    const [newHouseholdName, setNewHouseholdName] = useState('');
    const [joinCode, setJoinCode] = useState('');

    // Editar nome
    const [editNameOpen, setEditNameOpen] = useState(false);
    const [editedName, setEditedName] = useState('');

    // Novo convite
    const [inviteModalOpen, setInviteModalOpen] = useState(false);
    const [inviteEmail, setInviteEmail] = useState('');
    const [expiresInHours, setExpiresInHours] = useState('48');
    const [copiedCode, setCopiedCode] = useState<string | null>(null);

    // Confirmação de ações destrutivas / sensíveis
    const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

    const { data: household, isLoading } = useHousehold();
    const isOwner = household?.myRole === 'OWNER';

    const { data: invites = [], isLoading: isLoadingInvites } =
        useHouseholdInvites(Boolean(isOwner));

    const createHouseholdMutation = useCreateHousehold();
    const updateHouseholdMutation = useUpdateHousehold();
    const joinHouseholdMutation = useJoinHousehold();
    const leaveHouseholdMutation = useLeaveHousehold();
    const createInviteMutation = useCreateHouseholdInvite();
    const revokeInviteMutation = useRevokeHouseholdInvite();
    const removeMemberMutation = useRemoveHouseholdMember();
    const transferOwnershipMutation = useTransferHouseholdOwnership();

    async function handleCreateHousehold(e: React.FormEvent) {
        e.preventDefault();
        const trimmed = newHouseholdName.trim();
        if (trimmed.length < 2) {
            toast.error('Nome da família deve ter pelo menos 2 caracteres.');
            return;
        }

        try {
            await createHouseholdMutation.mutateAsync({ name: trimmed });
            setNewHouseholdName('');
            toast.success('Família criada com sucesso!');
        } catch (error) {
            toast.error(getApiErrorMessage(error));
        }
    }

    async function handleJoinHousehold(e: React.FormEvent) {
        e.preventDefault();
        const normalized = joinCode.trim().toUpperCase();
        if (normalized.length < 4) {
            toast.error('Informe um código de convite válido.');
            return;
        }

        try {
            await joinHouseholdMutation.mutateAsync({ code: normalized });
            setJoinCode('');
            toast.success('Você entrou na família!');
        } catch (error) {
            toast.error(getApiErrorMessage(error));
        }
    }

    async function handleUpdateName(e: React.FormEvent) {
        e.preventDefault();
        const trimmed = editedName.trim();
        if (trimmed.length < 2) {
            toast.error('Nome da família deve ter pelo menos 2 caracteres.');
            return;
        }

        try {
            await updateHouseholdMutation.mutateAsync({ name: trimmed });
            setEditNameOpen(false);
            toast.success('Nome da família atualizado.');
        } catch (error) {
            toast.error(getApiErrorMessage(error));
        }
    }

    async function handleCreateInvite(e: React.FormEvent) {
        e.preventDefault();
        const trimmedEmail = inviteEmail.trim().toLowerCase();

        try {
            const invite = await createInviteMutation.mutateAsync({
                ...(trimmedEmail ? { email: trimmedEmail } : {}),
                expiresInHours: Number(expiresInHours),
            });
            setInviteEmail('');
            setExpiresInHours('48');
            setInviteModalOpen(false);
            toast.success(`Convite ${invite.code} gerado com sucesso.`);
        } catch (error) {
            toast.error(getApiErrorMessage(error));
        }
    }

    async function handleCopyCode(code: string) {
        try {
            await navigator.clipboard.writeText(code);
            setCopiedCode(code);
            toast.success(`Código ${code} copiado!`);
            setTimeout(() => setCopiedCode(null), 2000);
        } catch {
            toast.error('Não foi possível copiar o código.');
        }
    }

    async function handleConfirmAction() {
        if (!confirmAction) return;

        try {
            if (confirmAction.type === 'leave') {
                const res = await leaveHouseholdMutation.mutateAsync();
                toast.success(res.message);
            } else if (confirmAction.type === 'remove') {
                const res = await removeMemberMutation.mutateAsync(
                    confirmAction.member.id,
                );
                toast.success(res.message);
            } else if (confirmAction.type === 'transfer') {
                await transferOwnershipMutation.mutateAsync(confirmAction.member.id);
                toast.success(
                    `Titularidade transferida para ${confirmAction.member.name}.`,
                );
            } else if (confirmAction.type === 'revoke') {
                const res = await revokeInviteMutation.mutateAsync(
                    confirmAction.inviteId,
                );
                toast.success(res.message);
            }
            setConfirmAction(null);
        } catch (error) {
            toast.error(getApiErrorMessage(error));
        }
    }

    const isConfirmPending =
        leaveHouseholdMutation.isPending ||
        removeMemberMutation.isPending ||
        transferOwnershipMutation.isPending ||
        revokeInviteMutation.isPending;

    if (isLoading) {
        return (
            <div className="space-y-4">
                <Skeleton className="h-36 w-full" />
                <Skeleton className="h-48 w-full" />
            </div>
        );
    }

    // ==================== ESTADO INDIVIDUAL (SEM FAMÍLIA) ====================
    if (!household) {
        return (
            <div className="space-y-4">
                <Card className="border-dashed bg-muted/20">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Users className="h-5 w-5 text-primary" />
                            Modo Individual Ativo
                        </CardTitle>
                        <CardDescription>
                            Sua conta funciona de forma independente. Você pode criar uma
                            família ou entrar usando um código de convite quando quiser — seus
                            lançamentos, contas e faturas continuam sempre vinculados a você.
                        </CardDescription>
                    </CardHeader>
                </Card>

                <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Criar uma família</CardTitle>
                            <CardDescription>
                                Crie um espaço familiar como titular (OWNER) para convidar seu
                                cônjuge ou familiares.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleCreateHousehold} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="household-name">Nome da família</Label>
                                    <Input
                                        id="household-name"
                                        placeholder="Ex.: Família Henrique & Kauterine"
                                        value={newHouseholdName}
                                        onChange={(e) => setNewHouseholdName(e.target.value)}
                                        required
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    className="w-full"
                                    disabled={createHouseholdMutation.isPending}
                                >
                                    <Plus className="mr-2 h-4 w-4" />
                                    {createHouseholdMutation.isPending
                                        ? 'Criando...'
                                        : 'Criar família'}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Entrar com convite</CardTitle>
                            <CardDescription>
                                Já recebeu um código no formato <code>FAM-XXXXXX</code>?
                                Vincule sua conta sem perder nenhum dado.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleJoinHousehold} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="invite-code">Código de convite</Label>
                                    <Input
                                        id="invite-code"
                                        className="font-mono uppercase"
                                        placeholder="FAM-XXXXXX"
                                        value={joinCode}
                                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                                        required
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    variant="secondary"
                                    className="w-full"
                                    disabled={joinHouseholdMutation.isPending}
                                >
                                    <KeyRound className="mr-2 h-4 w-4" />
                                    {joinHouseholdMutation.isPending
                                        ? 'Entrando...'
                                        : 'Entrar na família'}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </div>
        );
    }

    // ==================== ESTADO VINCULADO A UMA FAMÍLIA ====================
    const ownerBlockedFromLeaving = isOwner && household.members.length > 1;
    const selectedExpirationLabel =
        EXPIRATION_OPTIONS.find((opt) => opt.value === expiresInHours)?.label ??
        '48 horas (2 dias)';

    return (
        <div className="space-y-4">
            {/* Cabeçalho da Família */}
            <Card>
                <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <CardTitle>{household.name}</CardTitle>
                            <Badge variant={isOwner ? 'default' : 'secondary'}>
                                {isOwner ? (
                                    <>
                                        <Crown className="mr-1 h-3 w-3" />
                                        Titular (OWNER)
                                    </>
                                ) : (
                                    'Membro'
                                )}
                            </Badge>
                        </div>
                        <CardDescription>
                            Criada em {formatDateBR(household.createdAt)} •{' '}
                            {household.members.length}{' '}
                            {household.members.length === 1 ? 'membro' : 'membros'}
                        </CardDescription>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {isOwner && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setEditedName(household.name);
                                    setEditNameOpen(true);
                                }}
                            >
                                <Pencil className="mr-2 h-4 w-4" />
                                Renomear
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            disabled={ownerBlockedFromLeaving}
                            title={
                                ownerBlockedFromLeaving
                                    ? 'Transfira a titularidade para outro membro antes de sair'
                                    : 'Sair da família'
                            }
                            onClick={() => setConfirmAction({ type: 'leave' })}
                        >
                            <LogOut className="mr-2 h-4 w-4" />
                            Sair da família
                        </Button>
                    </div>
                </CardHeader>

                {ownerBlockedFromLeaving && (
                    <CardContent className="pt-0">
                        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                            Como titular, transfira a titularidade para outro membro abaixo
                            caso deseje sair desta família.
                        </p>
                    </CardContent>
                )}
            </Card>

            {/* Membros */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Membros</CardTitle>
                    <CardDescription>
                        Cada membro mantém suas próprias contas, faturas e lançamentos
                        preservados mesmo que saia da família.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Nome</TableHead>
                                    <TableHead>E-mail</TableHead>
                                    <TableHead>Papel</TableHead>
                                    {isOwner && <TableHead className="text-right">Ações</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {household.members.map((member) => {
                                    const isMe = member.id === user?.id;
                                    const memberIsOwner = member.householdRole === 'OWNER';

                                    return (
                                        <TableRow key={member.id}>
                                            <TableCell className="font-medium">
                                                {member.name}{' '}
                                                {isMe && (
                                                    <span className="text-xs text-muted-foreground">
                                                        (Você)
                                                    </span>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">
                                                {member.email}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={memberIsOwner ? 'default' : 'outline'}>
                                                    {memberIsOwner ? 'OWNER' : 'MEMBER'}
                                                </Badge>
                                            </TableCell>
                                            {isOwner && (
                                                <TableCell className="text-right">
                                                    {!isMe && (
                                                        <div className="flex justify-end gap-1">
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                title="Transferir titularidade"
                                                                onClick={() =>
                                                                    setConfirmAction({ type: 'transfer', member })
                                                                }
                                                            >
                                                                <ArrowRightLeft className="mr-1.5 h-3.5 w-3.5" />
                                                                Tornar titular
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                title="Remover membro"
                                                                onClick={() =>
                                                                    setConfirmAction({ type: 'remove', member })
                                                                }
                                                            >
                                                                <UserMinus className="h-4 w-4 text-destructive" />
                                                            </Button>
                                                        </div>
                                                    )}
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {/* Convites (apenas OWNER) */}
            {isOwner && (
                <Card>
                    <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle className="text-base">Convites</CardTitle>
                            <CardDescription>
                                Gere códigos temporários para novos membros entrarem pelo
                                cadastro ou pela aba Família.
                            </CardDescription>
                        </div>
                        <Button size="sm" onClick={() => setInviteModalOpen(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            Gerar convite
                        </Button>
                    </CardHeader>
                    <CardContent>
                        {isLoadingInvites ? (
                            <div className="space-y-2">
                                <Skeleton className="h-10 w-full" />
                                <Skeleton className="h-10 w-full" />
                            </div>
                        ) : invites.length === 0 ? (
                            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                                Nenhum convite gerado ainda.
                            </div>
                        ) : (
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Código</TableHead>
                                            <TableHead>Restrito ao e-mail</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Validade / Uso</TableHead>
                                            <TableHead className="text-right">Ações</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {invites.map((invite) => {
                                            const statusMeta = INVITE_STATUS_BADGE[invite.status];

                                            return (
                                                <TableRow key={invite.id}>
                                                    <TableCell>
                                                        <div className="flex items-center gap-2">
                                                            <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-semibold">
                                                                {invite.code}
                                                            </code>
                                                            {invite.status === 'PENDING' && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="h-7 w-7"
                                                                    title="Copiar código"
                                                                    onClick={() => handleCopyCode(invite.code)}
                                                                >
                                                                    {copiedCode === invite.code ? (
                                                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                                                    ) : (
                                                                        <Copy className="h-3.5 w-3.5" />
                                                                    )}
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-sm text-muted-foreground">
                                                        {invite.email ?? 'Qualquer e-mail'}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge className={statusMeta.className}>
                                                            {statusMeta.label}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-xs text-muted-foreground">
                                                        {invite.status === 'USED' && invite.usedBy
                                                            ? `Usado por ${invite.usedBy.name} em ${formatDateBR(invite.usedAt ?? '')}`
                                                            : `Expira em ${formatDateBR(invite.expiresAt)}`}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        {invite.status === 'PENDING' && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                title="Revogar convite"
                                                                onClick={() =>
                                                                    setConfirmAction({
                                                                        type: 'revoke',
                                                                        inviteId: invite.id,
                                                                        code: invite.code,
                                                                    })
                                                                }
                                                            >
                                                                <Trash2 className="h-4 w-4 text-destructive" />
                                                            </Button>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Modal Renomear Família */}
            <Dialog open={editNameOpen} onOpenChange={setEditNameOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Renomear família</DialogTitle>
                        <DialogDescription>
                            Atualize o nome de exibição do espaço familiar.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdateName} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="edit-household-name">Nome</Label>
                            <Input
                                id="edit-household-name"
                                value={editedName}
                                onChange={(e) => setEditedName(e.target.value)}
                                required
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditNameOpen(false)}
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                disabled={updateHouseholdMutation.isPending}
                            >
                                Salvar
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Gerar Convite */}
            <Dialog open={inviteModalOpen} onOpenChange={setInviteModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Gerar código de convite</DialogTitle>
                        <DialogDescription>
                            Compartilhe o código gerado com quem deseja convidar. O vínculo
                            não mescla nem apaga históricos individuais.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateInvite} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="invite-email">
                                Restringir a um e-mail (opcional)
                            </Label>
                            <Input
                                id="invite-email"
                                type="email"
                                placeholder="Ex.: esposa@email.com"
                                value={inviteEmail}
                                onChange={(e) => setInviteEmail(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>Validade do convite</Label>
                            <Select
                                value={expiresInHours}
                                onValueChange={(value) => {
                                    if (value !== null) setExpiresInHours(value);
                                }}
                            >
                                <SelectTrigger className="w-full min-w-0">
                                    <SelectValue>{selectedExpirationLabel}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {EXPIRATION_OPTIONS.map((opt) => (
                                        <SelectItem key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setInviteModalOpen(false)}
                            >
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={createInviteMutation.isPending}>
                                {createInviteMutation.isPending ? 'Gerando...' : 'Gerar código'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal de Confirmação */}
            <Dialog
                open={confirmAction !== null}
                onOpenChange={(open) => {
                    if (!open) setConfirmAction(null);
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {confirmAction?.type === 'leave' && 'Sair da família'}
                            {confirmAction?.type === 'remove' && 'Remover membro'}
                            {confirmAction?.type === 'transfer' && 'Transferir titularidade'}
                            {confirmAction?.type === 'revoke' && 'Revogar convite'}
                        </DialogTitle>
                        <DialogDescription>
                            {confirmAction?.type === 'leave' &&
                                (household.members.length <= 1
                                    ? 'Como você é o único membro, sair encerrará esta família. Todos os seus dados financeiros individuais serão mantidos.'
                                    : 'Você será desvinculado desta família e voltará ao modo individual. Todos os seus dados financeiros serão mantidos.')}
                            {confirmAction?.type === 'remove' &&
                                `Deseja desvincular ${confirmAction.member.name} da família? Os dados financeiros individuais dessa conta não serão afetados.`}
                            {confirmAction?.type === 'transfer' &&
                                `Deseja transferir o papel de titular (OWNER) para ${confirmAction.member.name}? Você passará a ser MEMBER.`}
                            {confirmAction?.type === 'revoke' &&
                                `Deseja revogar o convite ${confirmAction.code}? Ele deixará de funcionar imediatamente.`}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmAction(null)}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            variant={
                                confirmAction?.type === 'transfer' ? 'default' : 'destructive'
                            }
                            disabled={isConfirmPending}
                            onClick={handleConfirmAction}
                        >
                            {isConfirmPending ? 'Processando...' : 'Confirmar'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}