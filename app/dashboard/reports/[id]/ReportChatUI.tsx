"use client";

import { ReportConversation } from "@/components/ReportConversation";
import type { ReportView } from "@/lib/ui-types";
import { DefaultChatTransport } from "ai";
import { useChat } from "@ai-sdk/react";
import { useEffect, useState, useMemo } from "react";

function createTransport(reportId: string) {
  return new DefaultChatTransport({
    api: `/api/reports/${reportId}/chat`,
    prepareSendMessagesRequest: ({ body, messages }) => ({ body: { ...body, messages: messages.slice(-1) } }),
  });
}

export default function ReportChatUI({ report, onClose }: { report: ReportView, onClose?: () => void }) {
  const { id: reportId } = report;
  const companyName = report.company?.name || "the company";

  const transport = useMemo(() => createTransport(reportId), [reportId]);

  const [chatError, setChatError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState("google");

  const { messages, sendMessage, status, error, setMessages } = useChat({
    id: `report-chat-${reportId}`,
    transport,
    onError: (err) => {
      console.error("[ReportChatUI] useChat error:", err);
      setChatError(err.message || "Something went wrong");
    },
    onFinish: () => {
      setChatError(null);
    },
  });

  // Load the same durable history used by the prospect report.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/reports/${reportId}/chat`, { signal: controller.signal }).then(r => r.ok ? r.json() : []).then(data => { if (Array.isArray(data)) setMessages(data); }).catch(() => {});
    return () => controller.abort();
  }, [reportId, setMessages]);

  const industry = report.company?.industry?.trim();
  const potential = report.insights?.auditScores?.automationPotential;
  return (
    <ReportConversation company={companyName} messages={messages}
      busy={status === "submitted" || status === "streaming"} failed={!!(chatError || error)}
      send={text => {
        setChatError(null);
        void sendMessage({ text }, { body: { model: selectedModel } });
      }}
      staff={{
        model: selectedModel, selectModel: setSelectedModel, close: onClose,
        context: [
          report.score == null ? "Overall score unavailable" : `Overall score: ${report.score}/100`,
          industry ? `Industry: ${industry}` : "Industry unverified",
          potential == null ? "Automation potential not assessed" : `Automation potential: ${potential}/10`,
        ],
      }}
    />
  );
}
