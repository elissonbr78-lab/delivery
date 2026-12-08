'use client';

import { useState, useTransition } from 'react';
import {
    UserPlus,
    Shield,
    ShieldCheck,
    User as UserIcon,
    Mail,
    Lock,
    Eye,
    EyeOff,
    Loader2,
    CheckCircle2,
    AlertCircle,
    KeyRound,
    Trash2,
    Power,
    X,
} from 'lucide-react';
import {
    createUserAction,
    deleteUserAction,
    resetUserPasswordAction,
    updateUserAccessAction,
} from '@/app/admin/users/actions';
import type { AdminUser, UserRole } from '@/types';

interface UsersManagerProps {
    initialUsers: AdminUser[];
    currentUserId: string;
    currentUserRole: UserRole;
}

const ROLE_META: Record<UserRole, { label: string; badgeClass: string; description: string }> = {
    admin: {
        label: 'Administrateur',
        badgeClass: 'bg-[#4A5D28]/15 text-[#4A5D28] border-[#4A5D28]/30',
        description: 'Accès complet, y compris la gestion des utilisateurs et des paramètres.',
    },
    manager: {
        label: 'Gérant',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        description: 'Gestion des commandes, finances, stocks, produits et catégories.',
    },
    staff: {
        label: 'Équipe / Atelier',
        badgeClass: 'bg-stone-100 text-stone-700 border-stone-200',
        description: 'Préparation des commandes, suivi des stocks et consultation.',
    },
};

function formatDate(iso: string | null): string {
    if (!iso) return 'Jamais connecté';
    try {
        return new Intl.DateTimeFormat('fr-CH', {
            dateStyle: 'short',
            timeStyle: 'short',
        }).format(new Date(iso));
    } catch {
        return iso;
    }
}

export function UsersManager({
    initialUsers,
    currentUserId,
    currentUserRole,
}: UsersManagerProps) {
    const [users, setUsers] = useState<AdminUser[]>(initialUsers);
    const [isPending, startTransition] = useTransition();

    // Create form states
    const [creating, setCreating] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
        null
    );

    // Password reset modal state
    const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
    const [newPassword, setNewPassword] = useState('');
    const [confirmResetPassword, setConfirmResetPassword] = useState('');
    const [showResetPassword, setShowResetPassword] = useState(false);
    const [resetting, setResetting] = useState(false);

    // Per-row busy state
    const [busyUserId, setBusyUserId] = useState<string | null>(null);

    const isAdmin = currentUserRole === 'admin';
    const activeAdminCount = users.filter((u) => u.role === 'admin' && u.active).length;

    const showNotice = (type: 'success' | 'error', message: string) => {
        setFeedback({ type, message });
    };

    const handleCreateUser = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!isAdmin) return;

        setCreating(true);
        setFeedback(null);

        const form = event.currentTarget;
        const formData = new FormData(form);

        try {
            const res = await createUserAction(formData);
            if (!res.success) {
                showNotice('error', res.error);
                return;
            }

            setUsers((prev) => [...prev, res.user]);
            form.reset();
            showNotice(
                'success',
                `Utilisateur « ${res.user.name} » (${res.user.email}) créé avec succès.`
            );
        } catch {
            showNotice('error', "Une erreur est survenue lors de la création de l'utilisateur.");
        } finally {
            setCreating(false);
        }
    };

    const handleRoleChange = (user: AdminUser, nextRole: UserRole) => {
        if (!isAdmin || user.role === nextRole) return;
        setBusyUserId(user.id);
        setFeedback(null);

        startTransition(async () => {
            const res = await updateUserAccessAction({ userId: user.id, role: nextRole });
            if (!res.success) {
                showNotice('error', res.error);
            } else {
                setUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
                showNotice(
                    'success',
                    `Rôle de ${res.user.name} mis à jour (${ROLE_META[res.user.role].label}).`
                );
            }
            setBusyUserId(null);
        });
    };

    const handleToggleActive = (user: AdminUser) => {
        if (!isAdmin) return;
        const nextActive = !user.active;
        const confirmMsg = nextActive
            ? `Réactiver le compte de ${user.name} (${user.email}) ?`
            : `Désactiver le compte de ${user.name} (${user.email}) ? Ses sessions actives seront immédiatement fermées.`;

        if (!window.confirm(confirmMsg)) return;

        setBusyUserId(user.id);
        setFeedback(null);

        startTransition(async () => {
            const res = await updateUserAccessAction({ userId: user.id, active: nextActive });
            if (!res.success) {
                showNotice('error', res.error);
            } else {
                setUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
                showNotice(
                    'success',
                    nextActive
                        ? `Le compte de ${res.user.name} a été réactivé.`
                        : `Le compte de ${res.user.name} a été désactivé et ses sessions révoquées.`
                );
            }
            setBusyUserId(null);
        });
    };

    const handleResetPasswordSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!resetTarget || !isAdmin) return;

        setResetting(true);
        setFeedback(null);

        try {
            const res = await resetUserPasswordAction({
                userId: resetTarget.id,
                newPassword,
                confirmPassword: confirmResetPassword,
            });

            if (!res.success) {
                showNotice('error', res.error);
                return;
            }

            showNotice(
                'success',
                `Mot de passe de ${resetTarget.name} réinitialisé. Ses anciennes sessions ont été révoquées.`
            );
            setResetTarget(null);
            setNewPassword('');
            setConfirmResetPassword('');
        } finally {
            setResetting(false);
        }
    };

    const handleDeleteUser = (user: AdminUser) => {
        if (!isAdmin) return;
        const confirmed = window.confirm(
            `Supprimer définitivement l'utilisateur ${user.name} (${user.email}) ? Cette action est irréversible.`
        );
        if (!confirmed) return;

        setBusyUserId(user.id);
        setFeedback(null);

        startTransition(async () => {
            const res = await deleteUserAction(user.id);
            if (!res.success) {
                showNotice('error', res.error);
            } else {
                setUsers((prev) => prev.filter((u) => u.id !== user.id));
                showNotice('success', `L'utilisateur ${user.name} a été supprimé.`);
            }
            setBusyUserId(null);
        });
    };

    return (
        <div className="space-y-6">
            {/* Global Feedback Banner */}
            {feedback && (
                <div
                    role="status"
                    className={`flex items-start justify-between gap-3 p-4 rounded-2xl border text-sm ${
                        feedback.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                >
                    <div className="flex items-start gap-2.5">
                        {feedback.type === 'success' ? (
                            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
                        ) : (
                            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                        )}
                        <span className="font-medium">{feedback.message}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setFeedback(null)}
                        className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                        aria-label="Fermer le message"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
                {/* Create User Form */}
                <div className="bg-white border border-[#E8E1D5] rounded-2xl shadow-xs p-6 space-y-5">
                    <div className="flex items-center gap-2.5 border-b border-[#E8E1D5] pb-3">
                        <div className="w-9 h-9 rounded-xl bg-[#4A5D28]/10 text-[#4A5D28] flex items-center justify-center">
                            <UserPlus className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="font-bold text-base font-serif text-[#221E1B]">
                                Nouvel Utilisateur
                            </h2>
                            <p className="text-xs text-[#6F665E]">
                                Créer un accès personnel au panneau
                            </p>
                        </div>
                    </div>

                    {!isAdmin ? (
                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs leading-relaxed">
                            Seuls les utilisateurs ayant le rôle <strong>Administrateur</strong>{' '}
                            peuvent créer ou modifier des comptes.
                        </div>
                    ) : (
                        <form onSubmit={handleCreateUser} className="space-y-4">
                            <div className="space-y-1.5">
                                <label
                                    htmlFor="user_name"
                                    className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]"
                                >
                                    Nom complet
                                </label>
                                <div className="relative">
                                    <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74]" />
                                    <input
                                        id="user_name"
                                        name="name"
                                        type="text"
                                        required
                                        minLength={2}
                                        maxLength={120}
                                        placeholder="Ex: Marie Dupont"
                                        className="w-full pl-10 pr-4 py-2.5 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="user_email"
                                    className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]"
                                >
                                    Adresse e-mail (identifiant)
                                </label>
                                <div className="relative">
                                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74]" />
                                    <input
                                        id="user_email"
                                        name="email"
                                        type="email"
                                        required
                                        placeholder="marie@saveurlegere.ch"
                                        className="w-full pl-10 pr-4 py-2.5 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="user_role"
                                    className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]"
                                >
                                    Rôle &amp; Permissions
                                </label>
                                <select
                                    id="user_role"
                                    name="role"
                                    defaultValue="staff"
                                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                                >
                                    <option value="admin">
                                        Administrateur (Accès complet + Utilisateurs)
                                    </option>
                                    <option value="manager">
                                        Gérant (Commandes, Finances, Stocks, Produits)
                                    </option>
                                    <option value="staff">
                                        Équipe / Atelier (Commandes &amp; Préparation)
                                    </option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="user_password"
                                    className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]"
                                >
                                    Mot de passe
                                </label>
                                <div className="relative">
                                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74]" />
                                    <input
                                        id="user_password"
                                        name="password"
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        minLength={8}
                                        autoComplete="new-password"
                                        placeholder="Min. 8 caractères (lettres + chiffres)"
                                        className="w-full pl-10 pr-10 py-2.5 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#857B74] hover:text-[#221E1B] cursor-pointer"
                                        tabIndex={-1}
                                        aria-label="Afficher ou masquer le mot de passe"
                                    >
                                        {showPassword ? (
                                            <EyeOff className="w-4 h-4" />
                                        ) : (
                                            <Eye className="w-4 h-4" />
                                        )}
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="user_confirm_password"
                                    className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]"
                                >
                                    Confirmer le mot de passe
                                </label>
                                <div className="relative">
                                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#857B74]" />
                                    <input
                                        id="user_confirm_password"
                                        name="confirm_password"
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        minLength={8}
                                        autoComplete="new-password"
                                        placeholder="Répétez le mot de passe"
                                        className="w-full pl-10 pr-4 py-2.5 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] placeholder:text-[#A89E96] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28] transition-all"
                                    />
                                </div>
                                <p className="text-[11px] text-[#857B74]">
                                    Haché avec scrypt avant enregistrement. Ne partagez jamais un
                                    compte entre plusieurs personnes.
                                </p>
                            </div>

                            <button
                                type="submit"
                                disabled={creating}
                                className="w-full py-2.5 px-4 bg-[#4A5D28] hover:bg-[#3E4F21] text-white text-sm font-bold rounded-xl shadow-xs disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
                            >
                                {creating ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Création en cours...
                                    </>
                                ) : (
                                    <>
                                        <UserPlus className="w-4 h-4" />
                                        Créer l&apos;utilisateur
                                    </>
                                )}
                            </button>
                        </form>
                    )}
                </div>

                {/* Users List */}
                <div className="xl:col-span-2 bg-white border border-[#E8E1D5] rounded-2xl shadow-xs overflow-hidden">
                    <div className="px-6 py-4 border-b border-[#E8E1D5] flex flex-wrap items-center justify-between gap-2 bg-[#FAF7F2]/60">
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-[#4A5D28]" />
                            <h2 className="font-bold text-base font-serif text-[#221E1B]">
                                Comptes enregistrés ({users.length})
                            </h2>
                        </div>
                        <span className="text-xs text-[#6F665E]">
                            {users.filter((u) => u.active).length} actif(s) · {activeAdminCount}{' '}
                            administrateur(s)
                        </span>
                    </div>

                    <div className="divide-y divide-[#E8E1D5]/70">
                        {users.length === 0 ? (
                            <div className="p-10 text-center text-sm text-[#857B74]">
                                Aucun utilisateur enregistré.
                            </div>
                        ) : (
                            users.map((user) => {
                                const isSelf = user.id === currentUserId;
                                const isLastActiveAdmin =
                                    user.role === 'admin' && user.active && activeAdminCount <= 1;
                                const rowBusy = busyUserId === user.id || isPending;
                                const roleInfo = ROLE_META[user.role] || ROLE_META.staff;

                                return (
                                    <div
                                        key={user.id}
                                        className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                                            user.active
                                                ? 'hover:bg-[#FAF7F2]/60'
                                                : 'bg-stone-50/80 opacity-80'
                                        }`}
                                    >
                                        <div className="space-y-1 min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-bold text-sm text-[#221E1B] truncate">
                                                    {user.name}
                                                </span>
                                                {isSelf && (
                                                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-[#4A5D28] text-white">
                                                        Vous
                                                    </span>
                                                )}
                                                <span
                                                    className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${roleInfo.badgeClass}`}
                                                >
                                                    {roleInfo.label}
                                                </span>
                                                <span
                                                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${
                                                        user.active
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : 'bg-red-50 text-red-700 border-red-200'
                                                    }`}
                                                >
                                                    {user.active ? 'Actif' : 'Désactivé'}
                                                </span>
                                            </div>

                                            <p className="text-xs text-[#5B5550] font-mono truncate">
                                                {user.email}
                                            </p>
                                            <p className="text-[11px] text-[#857B74]">
                                                Dernière connexion : {formatDate(user.last_login_at)}
                                            </p>
                                        </div>

                                        {isAdmin && (
                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                <select
                                                    aria-label={`Rôle de ${user.name}`}
                                                    value={user.role}
                                                    disabled={rowBusy || isSelf || isLastActiveAdmin}
                                                    onChange={(e) =>
                                                        handleRoleChange(
                                                            user,
                                                            e.target.value as UserRole
                                                        )
                                                    }
                                                    className="px-2.5 py-1.5 text-xs font-medium bg-[#FAF7F2] border border-[#E8E1D5] rounded-lg text-[#221E1B] disabled:opacity-50 cursor-pointer"
                                                >
                                                    <option value="admin">Administrateur</option>
                                                    <option value="manager">Gérant</option>
                                                    <option value="staff">Équipe</option>
                                                </select>

                                                <button
                                                    type="button"
                                                    disabled={rowBusy}
                                                    onClick={() => {
                                                        setResetTarget(user);
                                                        setNewPassword('');
                                                        setConfirmResetPassword('');
                                                    }}
                                                    title="Réinitialiser le mot de passe"
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#5B5550] bg-[#FAF7F2] hover:bg-[#EFE7DA] border border-[#E8E1D5] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                                                >
                                                    <KeyRound className="w-3.5 h-3.5" />
                                                    <span className="hidden md:inline">Mot de passe</span>
                                                </button>

                                                <button
                                                    type="button"
                                                    disabled={rowBusy || isSelf || isLastActiveAdmin}
                                                    onClick={() => handleToggleActive(user)}
                                                    title={
                                                        user.active
                                                            ? 'Désactiver ce compte'
                                                            : 'Réactiver ce compte'
                                                    }
                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors disabled:opacity-40 cursor-pointer ${
                                                        user.active
                                                            ? 'text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-200'
                                                            : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                                                    }`}
                                                >
                                                    <Power className="w-3.5 h-3.5" />
                                                    <span>{user.active ? 'Désactiver' : 'Activer'}</span>
                                                </button>

                                                <button
                                                    type="button"
                                                    disabled={rowBusy || isSelf || isLastActiveAdmin}
                                                    onClick={() => handleDeleteUser(user)}
                                                    title="Supprimer l'utilisateur"
                                                    className="p-1.5 text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors disabled:opacity-40 cursor-pointer"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>

            {/* Password Reset Modal */}
            {resetTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                    <div className="w-full max-w-md bg-white border border-[#E8E1D5] rounded-2xl shadow-xl p-6 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-[#4A5D28]/10 text-[#4A5D28] flex items-center justify-center">
                                    <Shield className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-base font-serif text-[#221E1B]">
                                        Réinitialiser le mot de passe
                                    </h3>
                                    <p className="text-xs text-[#6F665E]">
                                        {resetTarget.name} ({resetTarget.email})
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setResetTarget(null)}
                                className="p-1 text-[#857B74] hover:text-[#221E1B] rounded-lg cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                            <div className="space-y-1.5">
                                <label
                                    htmlFor="reset_password"
                                    className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]"
                                >
                                    Nouveau mot de passe
                                </label>
                                <div className="relative">
                                    <input
                                        id="reset_password"
                                        type={showResetPassword ? 'text' : 'password'}
                                        required
                                        minLength={8}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Min. 8 caractères (lettres + chiffres)"
                                        className="w-full px-3.5 pr-10 py-2.5 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28]"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowResetPassword((p) => !p)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#857B74] hover:text-[#221E1B] cursor-pointer"
                                    >
                                        {showResetPassword ? (
                                            <EyeOff className="w-4 h-4" />
                                        ) : (
                                            <Eye className="w-4 h-4" />
                                        )}
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="reset_confirm_password"
                                    className="block text-xs font-semibold uppercase tracking-wider text-[#5B5550]"
                                >
                                    Confirmer le nouveau mot de passe
                                </label>
                                <input
                                    id="reset_confirm_password"
                                    type={showResetPassword ? 'text' : 'password'}
                                    required
                                    minLength={8}
                                    value={confirmResetPassword}
                                    onChange={(e) => setConfirmResetPassword(e.target.value)}
                                    placeholder="Répétez le mot de passe"
                                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#E8E1D5] rounded-xl text-sm text-[#221E1B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4A5D28]/20 focus:border-[#4A5D28]"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setResetTarget(null)}
                                    className="px-4 py-2 text-xs font-semibold text-[#5B5550] bg-[#FAF7F2] hover:bg-[#EFE7DA] rounded-xl border border-[#E8E1D5] cursor-pointer"
                                >
                                    Annuler
                                </button>
                                <button
                                    type="submit"
                                    disabled={resetting}
                                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#4A5D28] hover:bg-[#3E4F21] rounded-xl disabled:opacity-50 cursor-pointer"
                                >
                                    {resetting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                    Enregistrer le mot de passe
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

