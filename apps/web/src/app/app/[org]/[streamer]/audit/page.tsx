"use client";
import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import { useUserContext } from "@/contexts/user";
import { eden } from "@/lib/api/eden";
import { Button } from "@/components/ui/button";
import {
  MagnifyingGlassIcon,
  CaretRightIcon,
  CaretDownIcon,
  BroadcastIcon,
  XIcon,
} from "@phosphor-icons/react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { toast } from "@/components/custom-ui/toast";
import { cn, getFallbackInitial } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { motion, AnimatePresence } from "motion/react";
import { AutoHeight } from "@/components/animate-ui/primitives/effects/auto-height";
import JellyRadio from "@/components/JellyRadio";
import { Input } from "react-smooth-input";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  humanizeAuditAction,
  formatTableDate,
  AuditExpandedRowContent,
} from "@/lib/domain/audit-format";
import {
  DEFAULT_AUDIT_PAGE_SIZE,
  AUDIT_CLIENT_CACHE_TTL,
  STREAMER_CATEGORY_ACTIONS,
} from "@/consts/domain/audit";
import { useTinyUser, useTinyStreamer } from "@/lib/api/tiny-user-cache";
import { BoundedLruCache } from "@/lib/api/lru-cache";
import { isSafePathSegment } from "@/lib/security/security";
import type { AuditLogItem } from "@/types";
import { useStore } from "zustand";
import { coreStore } from "@/stores/core";
import { AnimateIcon } from "@animate-ui/react/icons";
import { RefreshCcw } from "@/components/animate-ui/icons/hugeicons/refresh-ccw";

const PAGE_SIZE = DEFAULT_AUDIT_PAGE_SIZE;
const streamerAuditCache = new BoundedLruCache<AuditLogItem[]>({
  maxEntries: 60,
  defaultTtlMs: AUDIT_CLIENT_CACHE_TTL,
});

function StreamerAuditRow({
  log,
  index = 0,
  isExpanded,
  onToggle,
  orgTarget,
}: {
  log: AuditLogItem;
  index?: number;
  isExpanded: boolean;
  onToggle: () => void;
  orgTarget: string;
}) {
  const lang = useStore(coreStore, (s) => s.lang);
  const oa = lang.data.app.org.audit;
  const { authFetch } = useUserContext();
  const info = humanizeAuditAction(log.action, log.payload, lang.data, lang.key);
  const userName = log.user?.name || (log.user?.email ? log.user.email.split("@")[0] : lang.data.common.user);
  const p = (log.payload && typeof log.payload === "object" ? log.payload : {}) as Record<string, unknown>;

  const isUserTarget = log.targetType === "MEMBER" || log.targetType === "USER";
  const targetUserId = isUserTarget
    ? (p.targetUserId
      ? String(p.targetUserId)
      : p.removedUserId
        ? String(p.removedUserId)
        : p.newOwnerUserId
          ? String(p.newOwnerUserId)
          : log.targetId
            ? String(log.targetId)
            : null)
    : p.targetUserId
      ? String(p.targetUserId)
      : p.removedUserId
        ? String(p.removedUserId)
        : p.newOwnerUserId
          ? String(p.newOwnerUserId)
          : null;

  const isStreamerTarget = log.targetType === "STREAMER";
  const targetStreamerId = isStreamerTarget
    ? (log.targetId ? String(log.targetId) : p.streamerId ? String(p.streamerId) : null)
    : null;

  const { user: targetUser, loading: targetUserLoading } = useTinyUser(
    authFetch,
    "",
    orgTarget,
    targetUserId,
    isExpanded,
  );

  const { streamer: targetStreamer, loading: targetStreamerLoading } = useTinyStreamer(
    authFetch,
    "",
    orgTarget,
    targetStreamerId,
    isExpanded,
  );

  return (
    <React.Fragment>
      <motion.tr
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{
          duration: 0.28,
          delay: Math.min(index * 0.03, 0.2),
          ease: [0.22, 1, 0.36, 1],
        }}
        onClick={onToggle}
        className={cn(
          "group transition-colors duration-100 cursor-pointer select-none",
          isExpanded ? "bg-muted/15" : "hover:bg-muted/10",
        )}
      >
        <TableCell className="py-3 pl-4 pr-1 text-center w-8">
          <CaretRightIcon
            size={11}
            weight="bold"
            className={cn(
              "text-muted-foreground/50 group-hover:text-foreground transition-transform duration-150 inline-block",
              isExpanded && "rotate-90 text-foreground",
            )}
          />
        </TableCell>

        <TableCell className="py-3 px-4 whitespace-nowrap">
          <div className="flex items-center gap-2.5">
            <Avatar className="size-7 rounded-full border border-border/60 shrink-0">
              {log.user.avatar ? (
                <AvatarImage src={log.user.avatar} alt={userName} />
              ) : null}
              <AvatarFallback className="text-[10px] font-medium bg-muted text-foreground">
                {getFallbackInitial(userName)}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col leading-tight">
              <span className="font-medium text-foreground text-xs">
                {userName}
              </span>
              <span className="text-[11px] text-muted-foreground/70 font-sans">
                {log.user.email}
              </span>
            </div>
          </div>
        </TableCell>

        <TableCell className="py-3 px-4 whitespace-nowrap">
          <div className="inline-flex items-center gap-2">
            <span className={cn("size-1.5 rounded-full shrink-0", info.dotClass)} />
            <span className="font-medium text-foreground text-xs">{info.title}</span>
          </div>
        </TableCell>

        <TableCell className="py-3 px-4 text-muted-foreground/80 text-xs hidden md:table-cell max-w-xs truncate">
          {info.description}
        </TableCell>

        <TableCell className="py-3 px-4 whitespace-nowrap text-xs">
          <div className="flex flex-col leading-tight">
            <span className="text-foreground/90 font-sans">{formatTableDate(log.createdAt, lang.key)}</span>
            <span className="text-[10px] text-muted-foreground/60 font-sans">
              {new Date(log.createdAt).toLocaleTimeString(lang.key, { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        </TableCell>

        <TableCell className="py-3 pr-6 pl-4 text-right whitespace-nowrap">
          <span
            onClick={async (e) => {
              e.stopPropagation();
              try {
                await navigator.clipboard.writeText(log.ipAddress || "");
                toast.success(oa.ip_copied);
              } catch {
                toast.error(oa.ip_copy_failed);
              }
            }}
            title={oa.copy_ip_title}
            className="font-sans tabular-nums text-[11px] text-muted-foreground/70 hover:text-foreground cursor-pointer select-text transition-colors"
          >
            {log.ipAddress}
          </span>
        </TableCell>
      </motion.tr>

      {isExpanded && (
        <TableRow className="bg-muted/15 hover:bg-muted/15 border-b border-border/40">
          <TableCell colSpan={6} className="py-3 px-6 pl-12">
            <AuditExpandedRowContent
              actor={log.user}
              action={log.action}
              targetType={log.targetType}
              targetId={log.targetId}
              payload={log.payload}
              createdAt={log.createdAt}
              ipAddress={log.ipAddress}
              targetUser={targetUser}
              targetUserLoading={targetUserLoading}
              targetStreamer={targetStreamer}
              targetStreamerLoading={targetStreamerLoading}
              orgTarget={orgTarget}
            />
          </TableCell>
        </TableRow>
      )}
    </React.Fragment>
  );
}

export default function StreamerAuditPage() {
  const lang = useStore(coreStore, (s) => s.lang);
  const sa = lang.data.app.streamer.audit;
  const oa = lang.data.app.org.audit;
  const auditTabs = useMemo(
    () => [
      { value: "ALL", label: lang.data.audit.categories.all },
      { value: "CHANNELS", label: lang.data.audit.categories.overlays_profile },
      { value: "GATEWAYS", label: lang.data.audit.categories.gateways },
      { value: "TRANSACTIONS", label: lang.data.audit.categories.transactions },
    ],
    [lang.data.audit.categories],
  );

  const routeParams = useParams();
  const { activeOrg, activeStreamer, authFetch, userInfo } = useUserContext();
  const rawOrg = String((routeParams?.org as string) || activeOrg?.id || activeOrg?.slug || "");
  const rawStreamer = String((routeParams?.streamer as string) || activeStreamer?.id || activeStreamer?.name || "");
  const orgTarget = isSafePathSegment(rawOrg) ? rawOrg : "";
  const streamerTarget = isSafePathSegment(rawStreamer) ? rawStreamer : "";
  const abortRef = React.useRef<AbortController | null>(null);

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const fetchLogs = useCallback(
    (forceRefresh = false) => {
      if (!orgTarget || !streamerTarget) return;

      const cacheKey = `${userInfo?.id || "anon"}:${orgTarget}:${streamerTarget}`;
      if (!forceRefresh) {
        const cached = streamerAuditCache.get(cacheKey);
        if (cached) {
          setLogs(cached);
          setLoading(false);
          return;
        }
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);

      eden.v1
        .org({ orgId: orgTarget })
        .streamers({ streamerId: streamerTarget })
        .audit.get({ fetch: { signal: controller.signal } })
        .then(({ data, error }) => {
          if (controller.signal.aborted || error || !data) return;
          if (Array.isArray(data.logs)) {
            setLogs(data.logs as unknown as AuditLogItem[]);
            streamerAuditCache.set(cacheKey, data.logs as unknown as AuditLogItem[]);
          }
        })
        .catch((err) => {
          if ((err as Error)?.name === "AbortError") return;
          toast.error(coreStore.getState().lang.data.app.streamer.audit.load_failed);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    },
    [orgTarget, streamerTarget, userInfo?.id],
  );

  useEffect(() => {
    let ignore = false;
    queueMicrotask(() => {
      if (!ignore) fetchLogs();
    });
    return () => {
      ignore = true;
      abortRef.current?.abort();
    };
  }, [fetchLogs]);

  const filteredLogs = useMemo(() => {
    let result = logs;
    if (categoryFilter !== "ALL") {
      const allowed = STREAMER_CATEGORY_ACTIONS[categoryFilter];
      if (allowed) {
        result = result.filter((log) => allowed.includes(log.action));
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((log) => {
        const info = humanizeAuditAction(log.action, log.payload, lang.data, lang.key);
        return (
          info.title.toLowerCase().includes(q) ||
          info.description.toLowerCase().includes(q) ||
          log.action.toLowerCase().includes(q) ||
          (log.user?.email || "").toLowerCase().includes(q) ||
          Boolean(log.user?.name && log.user.name.toLowerCase().includes(q)) ||
          (log.ipAddress || "").includes(q)
        );
      });
    }
    return result;
  }, [logs, categoryFilter, searchQuery, lang.data, lang.key]);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setCurrentPage(1);
  };

  const totalPages = Math.ceil(filteredLogs.length / PAGE_SIZE) || 1;
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredLogs.slice(start, start + PAGE_SIZE);
  }, [filteredLogs, currentPage]);


  const toggleRow = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const startIndex = filteredLogs.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(currentPage * PAGE_SIZE, filteredLogs.length);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full mx-auto max-w-384 px-4 pt-6 sm:px-8 sm:pt-10 lg:px-12 lg:pt-12 flex flex-col gap-6 z-10 min-h-0 flex-1"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="w-full">
          <div className="flex gap-4 items-center my-3">
            <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-medium tracking-tight text-foreground">
              {sa.title}
            </h1>
          </div>
          <div className="flex justify-between w-full items-center">
            <div className="flex flex-col">
              <span className="tracking-wider text-sm text-foreground/40">
                {sa.subtitle}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <AnimateIcon animateOnHover>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const cacheKey = `${userInfo?.id || "anon"}:${orgTarget}:${streamerTarget}`;
                    streamerAuditCache.delete(cacheKey);
                    fetchLogs(true);
                  }}
                  disabled={loading}
                  className="gap-1.5 text-xs rounded-xl p-3 h-max"
                >
                  <RefreshCcw
                    size={14}
                    className={cn(loading && "animate-spin")}
                  />
                  <span className="hidden sm:inline">{lang.data.common.refresh}</span>
                </Button>
              </AnimateIcon>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <JellyRadio
            items={auditTabs}
            value={categoryFilter}
            disabled={false}
            onChange={(value) => {
              setCategoryFilter(value);
              setCurrentPage(1);
            }}
            size="sm"
          />
        </div>

        <div className="relative w-full sm:w-96">
          <Input
            type="text"
            placeholder={sa.search_placeholder}
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            startContent={<MagnifyingGlassIcon size={16} className="text-muted-foreground" />}
            endContent={
              searchQuery ? (
                <button
                  type="button"
                  onClick={() => handleSearchChange("")}
                  className="text-muted-foreground hover:text-foreground p-1 rounded-md transition-colors cursor-pointer"
                  aria-label={lang.data.common.aria.clear_search}
                >
                  <XIcon size={14} />
                </button>
              ) : null
            }
            fontStyle={{
              fontFamily: "var(--font-sans)",
              fontWeight: "500",
              fontSize: "14px",
            }}
            className="w-full"
            classNames={{ base: "h-10 rounded-xl" }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-border/70 bg-card overflow-hidden shadow-sm flex flex-col justify-between">
        <AutoHeight
          deps={[loading, filteredLogs.length, expandedId]}
          transition={{
            type: "spring",
            stiffness: 280,
            damping: 28,
          }}
        >
          <Table containerClassName={cn(isAnimating ? "overflow-hidden" : "overflow-x-auto overflow-y-hidden")} className="w-full text-left text-xs border-collapse">
            <TableHeader>
              <TableRow className="border-b border-border/60 bg-muted/20 text-muted-foreground text-[10px] tracking-wider uppercase font-semibold hover:bg-muted/20">
                <TableHead className="py-3.5 pl-4 pr-1 w-9 text-center h-auto"></TableHead>
                <TableHead className="py-3.5 px-4 font-semibold text-muted-foreground/70 h-auto">{oa.actor}</TableHead>
                <TableHead className="py-3.5 px-4 font-semibold text-muted-foreground/70 h-auto">{oa.event}</TableHead>
                <TableHead className="py-3.5 px-4 font-semibold text-muted-foreground/70 hidden md:table-cell h-auto">{oa.summary}</TableHead>
                <TableHead className="py-3.5 px-4 font-semibold text-muted-foreground/70 h-auto">
                  <span className="flex items-center gap-1">
                    <span>{oa.timestamp}</span>
                    <CaretDownIcon size={11} className="text-muted-foreground/60" />
                  </span>
                </TableHead>
                <TableHead className="py-3.5 pr-6 pl-4 text-right font-semibold text-muted-foreground/70 h-auto">{oa.origin_ip}</TableHead>
              </TableRow>
            </TableHeader>

            <AnimatePresence mode="wait" initial={false}>
              {loading ? (
                <motion.tbody
                  key="loading-skeleton"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  onAnimationStart={() => setIsAnimating(true)}
                  onAnimationComplete={() => setIsAnimating(false)}
                  className="divide-y divide-border/40 [&_tr:last-child]:border-0"
                >
                  {Array.from({ length: 6 }).map((_, i) => (
                    <motion.tr
                      key={i}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: i * 0.025 }}
                      className="hover:bg-transparent"
                    >
                      <TableCell className="py-3.5 pl-4 pr-1 text-center">
                        <Skeleton className="size-5 rounded mx-auto" />
                      </TableCell>
                      <TableCell className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <Skeleton className="size-7 rounded-full shrink-0" />
                          <div className="flex flex-col gap-1 w-28">
                            <Skeleton className="h-3.5 w-full" />
                            <Skeleton className="h-2.5 w-3/4" />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-2">
                          <Skeleton className="size-1.5 rounded-full shrink-0" />
                          <Skeleton className="h-3.5 w-24 rounded" />
                        </div>
                      </TableCell>
                      <TableCell className="py-3.5 px-4 hidden md:table-cell">
                        <Skeleton className="h-3 w-48" />
                      </TableCell>
                      <TableCell className="py-3.5 px-4">
                        <div className="flex flex-col gap-1">
                          <Skeleton className="h-3.5 w-20 rounded" />
                          <Skeleton className="h-2.5 w-12 rounded" />
                        </div>
                      </TableCell>
                      <TableCell className="py-3.5 pr-6 pl-4 text-right">
                        <Skeleton className="h-4 w-20 ml-auto rounded" />
                      </TableCell>
                    </motion.tr>
                  ))}
                </motion.tbody>
              ) : paginatedLogs.length === 0 ? (
                <motion.tbody
                  key="empty-state"
                  initial={{ opacity: 0, y: 8, filter: "blur(3px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  onAnimationStart={() => setIsAnimating(true)}
                  onAnimationComplete={() => setIsAnimating(false)}
                  className="divide-y divide-border/40 [&_tr:last-child]:border-0"
                >
                  <TableRow>
                    <TableCell colSpan={6} className="py-16 text-center text-muted-foreground">
                      <div className="flex flex-col items-center gap-2.5">
                        <BroadcastIcon size={36} weight="duotone" className="text-foreground/60" />
                        <span className="font-medium text-foreground text-sm">{sa.empty_title}</span>
                        <span className="text-xs text-muted-foreground max-w-sm">
                          {sa.empty_desc}
                        </span>
                        {(searchQuery || categoryFilter !== "ALL") && (
                          <Button
                            variant="secondary"
                            size="xs"
                            onClick={() => {
                              setSearchQuery("");
                              setCategoryFilter("ALL");
                              setCurrentPage(1);
                            }}
                            className="mt-2 text-xs rounded-xl p-3 h-max"
                          >
                            {lang.data.common.reset_filters}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                </motion.tbody>
              ) : (
                <motion.tbody
                  key={`page-${currentPage}-${searchQuery}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  onAnimationStart={() => setIsAnimating(true)}
                  onAnimationComplete={() => setIsAnimating(false)}
                  className="divide-y divide-border/40 [&_tr:last-child]:border-0"
                >
                  {paginatedLogs.map((log, idx) => (
                    <StreamerAuditRow
                      key={log.id}
                      log={log}
                      index={idx}
                      isExpanded={expandedId === log.id}
                      onToggle={() => toggleRow(log.id)}
                      orgTarget={orgTarget}
                    />
                  ))}
                </motion.tbody>
              )}
            </AnimatePresence>
          </Table>
        </AutoHeight>

        <div className="flex items-center justify-between px-6 py-3.5 border-t border-border/60 bg-secondary/20 text-xs text-muted-foreground select-none">
          <div className="flex items-center gap-1.5">
            <span className="relative inline-flex items-center overflow-hidden h-4 font-medium text-foreground/80">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={`${startIndex}–${endIndex}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="tabular-nums font-sans"
                >
                  {filteredLogs.length > 0 ? `${startIndex}–${endIndex}` : "0"}
                </motion.span>
              </AnimatePresence>
            </span>
            <span>{lang.data.common.of}</span>
            <span className="relative inline-flex items-center overflow-hidden h-4 font-semibold text-foreground">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={filteredLogs.length}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="tabular-nums font-sans"
                >
                  {filteredLogs.length}
                </motion.span>
              </AnimatePresence>
            </span>
            <span>{lang.data.common.events}</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground/80 font-sans">
              <span>{lang.data.common.page}</span>
              <span className="relative inline-flex items-center overflow-hidden h-4 font-semibold text-foreground">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={currentPage}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="tabular-nums font-sans"
                  >
                    {currentPage}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span>{lang.data.common.of}</span>
              <span className="relative inline-flex items-center overflow-hidden h-4 font-medium text-foreground/80">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={totalPages}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="tabular-nums font-sans"
                  >
                    {totalPages}
                  </motion.span>
                </AnimatePresence>
              </span>
            </div>
            <Pagination className="mx-0 w-auto">
              <PaginationContent className="gap-1">
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault();
                      setCurrentPage((p) => Math.max(p - 1, 1));
                    }}
                    aria-disabled={currentPage <= 1}
                    tabIndex={currentPage <= 1 ? -1 : undefined}
                    className={cn(
                      "cursor-pointer",
                      currentPage <= 1 && "pointer-events-none opacity-40 cursor-not-allowed"
                    )}
                  />
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext
                    href="#"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault();
                      setCurrentPage((p) => Math.min(p + 1, totalPages));
                    }}
                    aria-disabled={currentPage >= totalPages}
                    tabIndex={currentPage >= totalPages ? -1 : undefined}
                    className={cn(
                      "cursor-pointer",
                      currentPage >= totalPages && "pointer-events-none opacity-40 cursor-not-allowed"
                    )}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
