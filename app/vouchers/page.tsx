import { redirect } from "next/navigation";
import { getCurrentUserServer } from "@/lib/server-auth";
import { AppLayout } from "@/components/layout/AppLayout";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { VoucherWorkspace } from "@/components/vouchers/VoucherWorkspace";

export default async function VouchersPage() {
  const user = await getCurrentUserServer();
  if (!user) redirect("/login");

  return (
    <AppLayout>
      <div className="flex h-screen bg-gray-50 dark:bg-gray-950">
        <Sidebar userRole={user.role} userName={user.name} />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <TopBar title="Voucher generator" />
          <main className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-600">Golden Venue</p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Create a booking voucher</h1>
                <p className="mt-1 text-sm text-gray-500">Save drafts, generate a PDF, and keep every voucher linked to your account.</p>
              </div>
            </div>
            <VoucherWorkspace />
          </main>
        </div>
      </div>
    </AppLayout>
  );
}