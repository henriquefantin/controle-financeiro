import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppLayout() {
    return (
        <div className="min-h-screen bg-muted/30">
            <Sidebar />
            <div className="flex min-h-screen flex-col lg:pl-64">
                <Topbar />
                <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}