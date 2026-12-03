import { getSettings } from '@/app/admin/actions';
import { SettingsForm } from '@/components/admin/settings-form';

export default async function SettingsPage() {
    const settings = await getSettings();

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Paramètres</h1>
                <p className="text-zinc-400 text-sm mt-1">Configurez les coordonnées du restaurant et le numéro WhatsApp suisse (+41)</p>
            </div>

            <SettingsForm initialData={settings} />
        </div>
    );
}
