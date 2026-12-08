'use client';

import React from 'react';
import { Sidebar } from './Sidebar';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F0F2F5]">
      {/* Navigation Sidebar */}
      <Sidebar />

      {/* Main Work Area Container */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Main scrollable viewport */}
        <div className="flex-1 overflow-y-auto focus:outline-hidden p-6 md:p-8">
          <div className="max-w-7xl mx-auto space-y-6">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
