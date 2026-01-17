"use client";

import { motion } from "framer-motion";
import { Clipboard, Check, Database, CreditCard, User, Calendar, FileText } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface InvoiceData {
  invoiceNumber?: string;
  date?: string;
  vendor?: string;
  total?: string;
  items?: Array<{ description: string; amount: string }>;
  currency?: string;
}

interface ResultsDisplayProps {
  data: InvoiceData;
}

export default function ResultsDisplay({ data }: ResultsDisplayProps) {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fields = [
    { label: "Invoice Number", value: data.invoiceNumber, icon: FileText },
    { label: "Date", value: data.date, icon: Calendar },
    { label: "Vendor", value: data.vendor, icon: User },
    { label: "Total Amount", value: `${data.currency || ""} ${data.total || ""}`, icon: CreditCard },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="mt-12 w-full max-w-4xl mx-auto space-y-6"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <Database className="h-6 w-6 text-blue-500" />
          Extracted Data
        </h2>
        <button
          onClick={copyToClipboard}
          className="flex items-center gap-2 rounded-lg bg-white/5 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-white/10 border border-white/10 transition-colors"
        >
          {copied ? <Check className="h-4 w-4 text-green-400" /> : <Clipboard className="h-4 w-4" />}
          {copied ? "Copied" : "Copy JSON"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {fields.map((field, idx) => (
          <div
            key={idx}
            className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-2"
          >
            <div className="flex items-center gap-2 text-sm text-zinc-500 font-medium">
              <field.icon className="h-4 w-4" />
              {field.label}
            </div>
            <div className="text-lg font-semibold text-white">
              {field.value || "Not found"}
            </div>
          </div>
        ))}
      </div>

      {data.items && data.items.length > 0 && (
        <div className="rounded-2xl bg-white/5 border border-white/10 overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/10 bg-white/5">
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-zinc-500">Description</th>
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-zinc-500 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.items.map((item, idx) => (
                <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-6 py-4 text-sm text-zinc-300">{item.description}</td>
                  <td className="px-6 py-4 text-sm text-white font-medium text-right">{item.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </motion.div>
  );
}
