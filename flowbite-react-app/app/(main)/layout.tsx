import { AppNavbar } from "@/components/ui/Navbar";
import { AppSidebar } from "@/components/ui/Sidebar";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Navbar — fixed di atas, full width */}
      <header className="fixed top-0 left-0 right-0 z-40 border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
        <AppNavbar />
      </header>

      <div className="flex pt-16">
        {/* Sidebar — fixed di sisi kiri, mulai di bawah navbar */}
        <aside className="fixed top-16 left-0 z-30 hidden h-[calc(100vh-4rem)] w-64 overflow-y-auto border-r border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800 lg:block">
          <AppSidebar />
        </aside>

        {/* Konten utama — beri margin kiri sebesar lebar sidebar */}
        <main className="w-full min-h-[calc(100vh-4rem)] lg:ml-64 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
