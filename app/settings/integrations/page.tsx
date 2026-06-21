import { redirect } from "next/navigation";
import { getCurrentUserServer } from "@/lib/server-auth";
import { UserRole } from "@/lib/constants";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { AppLayout } from "@/components/layout/AppLayout";
import { IntegrationsClient } from "./IntegrationsClient";

export default async function IntegrationsPage() {
  const user = await getCurrentUserServer();

  if (!user) {
    redirect("/login");
  }

  // Only admin can access integrations settings
  if (![UserRole.ADMIN].includes(user.role as UserRole)) {
    redirect("/dashboard");
  }

  return (
    <AppLayout>
      <div className="flex h-screen bg-gray-50 dark:bg-gray-950">
        <Sidebar userRole={user.role} userName={user.name} />
        <div className="flex-1 flex flex-col overflow-hidden lg:ml-0">
          <TopBar title="Integrations Settings" />
          <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-950">
            <IntegrationsClient />
          </main>
        </div>
      </div>
    </AppLayout>
  );
}