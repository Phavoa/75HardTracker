"use client";

import React from "react";
import Tracker from "./components/Tracker";

export default function Home() {
  return (
    <main>
      <div className="bg-white rounded-2xl shadow-2xl p-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              75 Hard — Progress Tracker
            </h1>
            <p className="text-sm text-gray-700">
              Local-first, beautiful UI. Track each day and stay disciplined.
            </p>
          </div>
        </header>

        <section className="mt-6">
          <Tracker />
        </section>
      </div>
    </main>
  );
}
