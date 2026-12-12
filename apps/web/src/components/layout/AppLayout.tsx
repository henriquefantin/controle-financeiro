import { Outlet } from 'react-router-dom';
import { GlobalLoadingIndicator } from './GlobalLoadingIndicator';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppLayout() {
    return (
        <div className="min-h-screen overflow-x-clip bg-muted/30">
            <GlobalLoadingIndicator />
            <Sidebar />
            <div className="flex min-h-screen min-w-0 flex-col lg:pl-64">
                <Topbar />
                <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 p-4 lg:p-6">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}