import { CreditCard, Store, Tags, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AccountsTab } from './components/AccountsTab';
import { CategoriesTab } from './components/CategoriesTab';
import { HouseholdTab } from './components/HouseholdTab';
import { MerchantsTab } from './components/MerchantsTab';

type SettingsTabKey = 'accounts' | 'categories' | 'merchants' | 'household';

const TABS: Array<{
    key: SettingsTabKey;
    label: string;
    icon: typeof CreditCard;
}> = [
        { key: 'accounts', label: 'Contas e Cartões', icon: CreditCard },
        { key: 'categories', label: 'Categorias', icon: Tags },
        { key: 'merchants', label: 'Estabelecimentos', icon: Store },
        { key: 'household', label: 'Família', icon: Users },
    ];

function isValidTab(value: string | null): value is SettingsTabKey {
    return (
        value === 'accounts' ||
        value === 'categories' ||
        value === 'merchants' ||
        value === 'household'
    );
}

export function SettingsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const tabParam = searchParams.get('tab');
    const activeTab: SettingsTabKey = isValidTab(tabParam)
        ? tabParam
        : 'accounts';

    function handleSelectTab(tab: SettingsTabKey) {
        setSearchParams({ tab }, { replace: true });
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">
                    Configurações e Cadastros
                </h1>
                <p className="text-sm text-muted-foreground">
                    Gerencie suas contas, cartões, taxonomia de categorias,
                    estabelecimentos e vínculo familiar.
                </p>
            </div>

            <div
                role="tablist"
                aria-label="Seções de configurações"
                className="flex flex-wrap gap-2 border-b pb-3"
            >
                {TABS.map(({ key, label, icon: Icon }) => {
                    const isActive = activeTab === key;
                    return (
                        <button
                            key={key}
                            role="tab"
                            type="button"
                            aria-selected={isActive}
                            onClick={() => handleSelectTab(key)}
                            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${isActive
                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                    : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                                }`}
                        >
                            <Icon className="h-4 w-4" />
                            {label}
                        </button>
                    );
                })}
            </div>

            <div>
                {activeTab === 'accounts' && <AccountsTab />}
                {activeTab === 'categories' && <CategoriesTab />}
                {activeTab === 'merchants' && <MerchantsTab />}
                {activeTab === 'household' && <HouseholdTab />}
            </div>
        </div>
    );
}