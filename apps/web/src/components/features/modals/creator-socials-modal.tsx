"use client";

import React, { useEffect, useState } from "react";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { Input } from "react-smooth-input";
import { useStore } from "zustand";
import { coreStore } from "@/hooks/store/core";
import { formatI18n } from "@/lib/i18n";
import { SOCIAL_PLATFORMS } from "@/consts/social";
import { getApiUrl } from "@/lib/api";
import { cn, getSocialUrl } from "@/lib/utils";
import type { SocialLinkRecord, SocialPlatformKey } from "@/types/social.types";
import {
  SortableStack,
  SortableListGroup,
  SortableListItem,
  SortableListHandle,
  SortableListItemContent,
  SortableListUndo,
} from "@/components/motion/sortable-stack";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/custom-ui/toast";
import { ScrollArea } from "@/components/ui/scroll-area";

interface DraftSocialLink {
  id: string;
  platform: number;
  platformKey: SocialPlatformKey;
  label: string;
  value: string;
  disabled: boolean;
}

const MAX_SOCIAL_LINKS = 12;
const PLATFORM_BY_KEY = new Map(SOCIAL_PLATFORMS.map((p) => [p.key as string, p]));
const PLATFORM_BY_CODE = new Map(SOCIAL_PLATFORMS.map((p) => [p.code as number, p]));

const SMOOTH_INPUT_FONT = {
  fontFamily: "var(--font-baijamjuree)",
  fontSize: "13px",
};

function recordToDraft(row: SocialLinkRecord, idx: number): DraftSocialLink {
  const meta =
    PLATFORM_BY_KEY.get(row.platformName?.toLowerCase() ?? "") ??
    PLATFORM_BY_CODE.get(row.platform) ??
    SOCIAL_PLATFORMS[SOCIAL_PLATFORMS.length - 1];
  return {
    id: row.id || `row-${idx}`,
    platform: meta.code,
    platformKey: meta.key,
    label: row.label ?? "",
    value: row.value,
    disabled: Boolean(row.disabledAt),
  };
}

export interface CreatorSocialsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgSegment: string;
  streamerSegment: string;
  initialSocials?: SocialLinkRecord[] | null;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  onSaved: (links: SocialLinkRecord[]) => void;
}

export function CreatorSocialsModal({
  open,
  onOpenChange,
  orgSegment,
  streamerSegment,
  initialSocials,
  authFetch,
  onSaved,
}: CreatorSocialsModalProps) {
  const lang = useStore(coreStore, (s) => s.lang);
  const sm = lang.data.app.profile.socials;

  const [items, setItems] = useState<DraftSocialLink[]>(() =>
    initialSocials ? initialSocials.map(recordToDraft) : [],
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [newPlatformKey, setNewPlatformKey] = useState<SocialPlatformKey>("twitch");
  const [newLabel, setNewLabel] = useState("");
  const [newValue, setNewValue] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const endpointUrl =
    orgSegment && streamerSegment
      ? getApiUrl(
          `/api/v1/org/${encodeURIComponent(orgSegment)}/streamers/${encodeURIComponent(streamerSegment)}/socials`,
        )
      : "";

  useEffect(() => {
    if (!open || !endpointUrl) return;
    const controller = new AbortController();

    void (async () => {
      setLoading(true);
      setFormError(null);
      if (initialSocials) {
        setItems(initialSocials.map(recordToDraft));
      }
      try {
        const res = await authFetch(endpointUrl, { signal: controller.signal });
        if (!res.ok || controller.signal.aborted) return;
        const rows: SocialLinkRecord[] = await res.json();
        if (!controller.signal.aborted && Array.isArray(rows)) {
          setItems(rows.map(recordToDraft));
        }
      } catch {
        // keep initialSocials state
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [open, endpointUrl, authFetch, initialSocials]);

  const getPlatformLabel = (key: SocialPlatformKey, fallback: string): string =>
    (sm as Record<string, string>)[key] || fallback;

  const selectedMeta = PLATFORM_BY_KEY.get(newPlatformKey) ?? SOCIAL_PLATFORMS[0];
  const SelectedIcon = selectedMeta.icon;
  const selectedLabel = getPlatformLabel(selectedMeta.key, selectedMeta.label);
  const isAtLimit = items.length >= MAX_SOCIAL_LINKS;

  const handleAdd = () => {
    setFormError(null);
    if (isAtLimit) {
      setFormError(formatI18n(sm.max_links_error, { max: MAX_SOCIAL_LINKS }));
      return;
    }

    const trimmedValue = newValue.trim();
    if (!trimmedValue) {
      setFormError(newPlatformKey === "custom" ? sm.enter_url_error : sm.enter_handle_error);
      return;
    }

    if (newPlatformKey === "custom" && !trimmedValue.startsWith("https://")) {
      setFormError(sm.custom_https_error);
      return;
    }

    const resolvedUrl = getSocialUrl(newPlatformKey, trimmedValue);
    if (!resolvedUrl) {
      setFormError(
        newPlatformKey === "custom"
          ? sm.custom_url_error
          : formatI18n(sm.invalid_handle_error, { platform: selectedLabel }),
      );
      return;
    }

    setItems((prev) => [
      ...prev,
      {
        id: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        platform: selectedMeta.code,
        platformKey: selectedMeta.key,
        label: newLabel.trim().slice(0, 64),
        value: trimmedValue,
        disabled: false,
      },
    ]);
    setNewLabel("");
    setNewValue("");
  };

  const handleToggle = (id: string, checked: boolean) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, disabled: !checked } : item)),
    );
  };

  const handleRemove = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSave = async () => {
    if (!endpointUrl || saving) return;
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        socials: items.map((item, idx) => ({
          platform: item.platform,
          value: item.value,
          label: item.label.trim() || null,
          sortOrder: idx,
          disabled: item.disabled,
        })),
      };

      const res = await authFetch(endpointUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        setFormError(msg || sm.save_failed);
        toast.error(msg || sm.save_failed);
        return;
      }

      const saved: SocialLinkRecord[] = await res.json();
      onSaved(saved);
      toast.success(sm.saved_toast);
      onOpenChange(false);
    } catch {
      setFormError(sm.network_error);
      toast.error(sm.network_error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg p-0">
        <DialogHeader className="p-5 pb-0">
          <div className="flex items-center justify-between pr-7">
            <DialogTitle>{sm.modal_title}</DialogTitle>
            <Badge
              variant={isAtLimit ? "destructive" : "secondary"}
              className="rounded-lg px-2 py-0.5 text-[11px] font-semibold tabular-nums"
            >
              {items.length} / {MAX_SOCIAL_LINKS}
            </Badge>
          </div>
          <DialogDescription>
            {formatI18n(sm.modal_desc, { max: MAX_SOCIAL_LINKS })}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2.5 px-5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Select
                value={newPlatformKey}
                onValueChange={(val) => {
                  if (val) {
                    setNewPlatformKey(val as SocialPlatformKey);
                    setFormError(null);
                  }
                }}
              >
                <SelectTrigger className="h-10! w-full rounded-xl border-0 bg-input dark:bg-input/30 dark:hover:bg-input/50 px-3 text-xs font-medium">
                  <SelectValue>
                    <span className="flex items-center gap-2 truncate">
                      <SelectedIcon className="size-4 shrink-0 text-foreground" weight="fill" />
                      <span className="truncate font-medium text-foreground">{selectedLabel}</span>
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-2xl p-1" alignItemWithTrigger={false}>
                  {SOCIAL_PLATFORMS.map((p) => {
                    const Icon = p.icon;
                    return (
                      <SelectItem
                        key={p.key}
                        value={p.key}
                        className="rounded-xl px-2.5 py-2 text-xs font-medium"
                      >
                        <Icon className="size-4 shrink-0" weight="fill" />
                        <span>{getPlatformLabel(p.key, p.label)}</span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>

              <Input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                maxLength={64}
                placeholder={sm.label_placeholder}
                fontStyle={SMOOTH_INPUT_FONT}
                classNames={{
                  base: "h-10 rounded-xl bg-input dark:bg-input/30 dark:hover:bg-input/50 transition-all",
                  container: "w-full",
                }}
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  type="text"
                  value={newValue}
                  onChange={(e) => {
                    setNewValue(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAdd();
                    }
                  }}
                  maxLength={320}
                  placeholder={selectedMeta.placeholder}
                  fontStyle={SMOOTH_INPUT_FONT}
                  classNames={{
                    base: "h-10 rounded-xl bg-input dark:bg-input/30 dark:hover:bg-input/50 transition-all",
                    container: "w-full",
                  }}
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleAdd}
                disabled={saving || isAtLimit}
                className="h-10 rounded-xl px-3.5 text-xs font-semibold shrink-0 gap-1.5"
              >
                <PlusIcon className="size-3.5" weight="bold" />
                {sm.add}
              </Button>
            </div>

            {formError && (
              <p role="alert" className="text-[11px] font-medium text-destructive px-0.5">
                {formError}
              </p>
            )}
          </div>

          <ScrollArea className="max-h-72 overflow-y-auto overscroll-contain">
            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center px-5 py-8">
                <Spinner className="size-5 text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-foreground/10 px-5 py-6 text-center text-xs text-muted-foreground">
                {sm.empty}
              </div>
            ) : (
              <SortableStack
                items={items}
                onItemsChange={setItems}
                getItemLabel={(item) => {
                  const meta = PLATFORM_BY_KEY.get(item.platformKey) ?? SOCIAL_PLATFORMS[0];
                  return item.label || `${getPlatformLabel(meta.key, meta.label)} (${item.value})`;
                }}
                label={sm.modal_title}
                disabled={saving}
                className="px-5 max-w-none"
              >
                {(orderedItems) => (
                  <>
                    <SortableListGroup className="flex flex-col">
                      {orderedItems.map((item) => {
                        const meta = PLATFORM_BY_KEY.get(item.platformKey) ?? SOCIAL_PLATFORMS[0];
                        const Icon = meta.icon;
                        const platformLabel = getPlatformLabel(meta.key, meta.label);
                        return (
                          <SortableListItem
                            key={item.id}
                            id={item.id}
                            className={cn(
                              "flex items-center gap-2 rounded-xl border-0 bg-background px-2.5 py-2 transition-opacity",
                              item.disabled && "opacity-55",
                            )}
                          >
                            <SortableListHandle className="text-muted-foreground hover:text-foreground w-4 -ml-1" />
                            <div
                              className={cn(
                                "flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-foreground/85",
                              )}
                            >
                              <Icon className="size-4" weight="fill" />
                            </div>
                            <SortableListItemContent>
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-foreground">
                                  {item.label || platformLabel}
                                </span>
                                {item.label && (
                                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                    {platformLabel}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-[11px] text-muted-foreground">{item.value}</p>
                            </SortableListItemContent>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <Switch
                                size="sm"
                                checked={!item.disabled}
                                onCheckedChange={(checked) => handleToggle(item.id, Boolean(checked))}
                                aria-label={item.label || platformLabel}
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => handleRemove(item.id)}
                                aria-label={sm.remove_aria}
                                className="size-7 rounded-lg text-destructive hover:text-destructive"
                              >
                                <TrashIcon className="size-3.5" />
                              </Button>
                            </div>
                          </SortableListItem>
                        );
                      })}
                    </SortableListGroup>
                    <SortableListUndo className="mt-2" />
                  </>
                )}
              </SortableStack>
            )}
          </ScrollArea>
        </div>

        <DialogFooter className="p-5 pt-0">
          <Button
            type="button"
            variant="secondary"
            className="rounded-xl p-3 h-max"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {lang.data.common.cancel}
          </Button>
          <Button
            type="button"
            className="rounded-xl p-3 h-max"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? <Spinner className="size-4" /> : sm.save_changes}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default CreatorSocialsModal;
