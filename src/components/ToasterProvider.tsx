"use client";

import { Toaster } from "react-hot-toast";

export function ToasterProvider() {
  return (
    <Toaster
      position="top-center"
      toastOptions={{
        duration: 3000,
        style: {
          background: "#1E293B",
          color: "#F8FAFC",
          border: "1px solid #334155",
          borderRadius: "12px",
          fontSize: "14px",
          padding: "12px 16px",
        },
        success: {
          iconTheme: {
            primary: "#10B981",
            secondary: "#F8FAFC",
          },
        },
        error: {
          iconTheme: {
            primary: "#EF4444",
            secondary: "#F8FAFC",
          },
        },
      }}
    />
  );
}
