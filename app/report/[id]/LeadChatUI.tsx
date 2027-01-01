"use client";

import { ReportConversation } from "@/components/ReportConversation";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useMemo } from "react";

export default function LeadChatUI({ reportId, companyName }: { reportId: string; companyName: string }) {
  const transport = useMemo(() => new DefaultChatTransport({
    api: `/api/reports/${reportId}/chat`,
    prepareSendMessagesRequest: ({ body, messages }) => ({ body: { ...body, messages: messages.slice(-1) } }),
  }), [reportId]);
  const { messages, sendMessage, status, setMessages, error } = useChat({ transport });
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/reports/${reportId}/chat`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(history => {
        if (!controller.signal.aborted && Array.isArray(history)) {
          setMessages(current => current.length ? current : history);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [reportId, setMessages]);

  return (
    <ReportConversation company={companyName} messages={messages} busy={busy} failed={!!error}
      send={text => { void sendMessage({ text }); }} />
  );
}
