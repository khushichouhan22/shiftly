"use client";

import { useState } from "react";
import { Card, ChatBubble, GameObject, cn } from "@/components/ui";
import type { ManagerBossChat, ManagerBossChatTurn } from "@/lib/manager";
import { formatShortDate } from "../assignments/assignment-helpers";
import { bossMoodTone, formatBossChatStatus } from "./member-helpers";

export interface BossChatsPanelProps {
  bossChats: readonly ManagerBossChat[];
}

const SCORE_METRICS: ReadonlyArray<{
  key: keyof ManagerBossChatTurn["scores"];
  label: string;
}> = [
  { key: "empathy", label: "Empathy" },
  { key: "ownership", label: "Ownership" },
  { key: "clarity", label: "Clarity" },
  { key: "solution", label: "Solution" },
  { key: "tone", label: "Tone" },
];

export function BossChatsPanel({ bossChats }: BossChatsPanelProps) {
  const [selectedId, setSelectedId] = useState<string>(bossChats[0]?.id ?? "");
  const [expandedNotes, setExpandedNotes] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const selectedChat =
    bossChats.find((chat) => chat.id === selectedId) ?? bossChats[0] ?? null;

  function toggleNotes(turnId: string) {
    setExpandedNotes((prev) => {
      const next = new Set(prev);
      if (next.has(turnId)) {
        next.delete(turnId);
      } else {
        next.add(turnId);
      }
      return next;
    });
  }

  return (
    <section aria-label="Boss chats" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-extrabold tracking-tight text-ink">
          Boss chats ({bossChats.length})
        </h2>
        <p className="text-xs font-semibold text-ink-soft">
          Employees&apos; practice chats are visible to their manager.
        </p>
      </div>

      {bossChats.length === 0 ? (
        <Card
          tone="paper"
          padding="lg"
          className="flex flex-col items-center gap-2 rounded-card text-center"
        >
          <GameObject name="headset" size={56} />
          <p className="text-base font-extrabold text-ink">
            No boss chats recorded yet
          </p>
          <p className="text-sm font-medium text-ink-soft">
            Practice conversations will appear here once this member starts a
            boss challenge.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
          {/* Left: list of boss chats */}
          <ul
            aria-label="Boss chat sessions"
            className="flex flex-col gap-2"
          >
            {bossChats.map((chat) => {
              const active = selectedChat?.id === chat.id;
              const statusMeta = formatBossChatStatus(chat.status);
              return (
                <li key={chat.id}>
                  <button
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => setSelectedId(chat.id)}
                    className={cn(
                      "w-full rounded-[18px] p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink",
                      active
                        ? "bg-ink text-cream"
                        : "bg-paper text-ink hover:bg-muted/70",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-extrabold">
                        {chat.personaName}
                      </span>
                      <span
                        className={cn(
                          "rounded-pill px-2.5 py-0.5 text-xs font-extrabold",
                          statusMeta.pillClass,
                        )}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "mt-1 text-xs font-semibold",
                        active ? "text-cream/80" : "text-ink-soft",
                      )}
                    >
                      {chat.categoryName}
                    </p>
                    <div
                      className={cn(
                        "mt-2 flex items-center justify-between text-xs font-bold",
                        active ? "text-lime" : "text-ink-soft",
                      )}
                    >
                      <span>{formatShortDate(chat.startedAt)}</span>
                      <span>
                        {chat.stars !== null
                          ? `${chat.stars}/3 stars`
                          : "No stars"}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Right: selected conversation transcript */}
          {selectedChat && (
            <Card tone="paper" padding="none" className="rounded-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-muted px-4 py-3.5">
                <div>
                  <h3 className="text-base font-extrabold text-ink">
                    {selectedChat.personaName}
                  </h3>
                  <p className="text-xs font-semibold text-ink-soft">
                    {selectedChat.categoryName} ·{" "}
                    {formatShortDate(selectedChat.startedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-pill px-3 py-1 text-xs font-extrabold",
                      formatBossChatStatus(selectedChat.status).pillClass,
                    )}
                  >
                    {formatBossChatStatus(selectedChat.status).label}
                  </span>
                  {selectedChat.stars !== null && (
                    <span className="rounded-pill bg-muted px-3 py-1 text-xs font-extrabold text-ink">
                      {selectedChat.stars}/3 stars
                    </span>
                  )}
                  {selectedChat.xpEarned !== null && (
                    <span className="rounded-pill bg-lime px-3 py-1 text-xs font-extrabold text-ink">
                      +{selectedChat.xpEarned} XP
                    </span>
                  )}
                </div>
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-label={`Transcript with ${selectedChat.personaName}`}
                className="max-h-[560px] space-y-4 overflow-y-auto bg-cream/55 p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-lav-ink"
              >
                {selectedChat.turns.length === 0 ? (
                  <p className="rounded-xl bg-paper p-4 text-sm font-medium text-ink-soft">
                    No messages in this conversation yet.
                  </p>
                ) : (
                  selectedChat.turns.map((turn, index) => {
                    const mood = bossMoodTone(turn.moodAfter);
                    const isOpen = expandedNotes.has(turn.id);
                    const notesId = `coach-notes-${turn.id}`;

                    return (
                      <div
                        key={turn.id}
                        className="space-y-2.5 rounded-[18px] bg-paper/75 p-3.5"
                      >
                        <div className="text-xs font-extrabold text-ink-soft uppercase">
                          Turn {index + 1}
                        </div>

                        <div className="space-y-2">
                          <div className="flex flex-col items-end gap-1">
                            <span className="text-xs font-bold text-ink-soft">
                              Employee
                            </span>
                            <ChatBubble from="user" className="max-w-[70%] text-sm">
                              {turn.employeeMessage}
                            </ChatBubble>
                          </div>

                          <div className="flex flex-col items-start gap-1">
                            <span className="text-xs font-bold text-ink-soft">
                              {selectedChat.personaName}
                            </span>
                            <ChatBubble
                              from="customer"
                              className="max-w-[70%] bg-lav/50 text-sm text-ink"
                            >
                              {turn.customerReply}
                            </ChatBubble>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="flex min-w-44 flex-1 items-center gap-2.5">
                            <span className="text-xs font-bold text-ink-soft">
                              Mood after turn
                            </span>
                            <div
                              role="meter"
                              aria-label={`Customer mood after turn ${index + 1}`}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={mood.clamped}
                              className="h-2 w-24 overflow-hidden rounded-pill bg-muted"
                            >
                              <div
                                className={cn("h-full rounded-pill", mood.barClass)}
                                style={{ width: `${mood.clamped}%` }}
                              />
                            </div>
                            <span
                              className={cn(
                                "rounded-pill px-2.5 py-0.5 text-xs font-extrabold tabular-nums",
                                mood.pillClass,
                              )}
                            >
                              {mood.clamped}%
                            </span>
                          </div>

                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={notesId}
                            onClick={() => toggleNotes(turn.id)}
                            className="min-h-8 rounded-pill bg-lav/45 px-3 text-xs font-extrabold text-ink transition-colors hover:bg-lav focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                          >
                            AI coach notes
                          </button>
                        </div>

                        {isOpen && (
                          <div
                            id={notesId}
                            className="space-y-3 rounded-xl bg-cream p-3.5 text-sm"
                          >
                            <p className="font-medium text-ink">
                              {turn.feedback}
                            </p>
                            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                              {SCORE_METRICS.map((metric) => (
                                <div
                                  key={metric.key}
                                  className="rounded-xl bg-paper px-2.5 py-2 text-center"
                                >
                                  <dt className="text-xs font-bold text-ink-soft">
                                    {metric.label}
                                  </dt>
                                  <dd className="mt-0.5 text-sm font-extrabold tabular-nums text-ink">
                                    {turn.scores[metric.key]}/10
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          )}
        </div>
      )}
    </section>
  );
}
