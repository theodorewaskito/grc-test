"use client";

import { useState } from "react";
import { AppNavbar } from "@/components/ui/Navbar";
import { AppSidebar } from "@/components/ui/Sidebar";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Navbar — fixed di atas, full width */}
      <header className="fixed top-0 left-0 right-0 z-40 border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
        <AppNavbar onMenuClick={() => setSidebarOpen(true)} />
      </header>

      <div className="flex pt-16">
        {/* Sidebar desktop — fixed di sisi kiri */}
        <aside className="fixed top-16 left-0 z-30 hidden h-[calc(100vh-4rem)] overflow-y-auto border-r border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800 lg:block">
          <AppSidebar />
        </aside>

        {/* Sidebar mobile — overlay dengan backdrop */}
        {sidebarOpen && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-40 bg-gray-900/50 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            {/* Sidebar */}
            <aside className="fixed top-16 left-0 z-50 h-[calc(100vh-4rem)] overflow-y-auto border-r border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800 lg:hidden">
              <AppSidebar />
            </aside>
          </>
        )}

        {/* Konten utama */}
        <main className="w-full min-h-[calc(100vh-4rem)] lg:ml-64 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
