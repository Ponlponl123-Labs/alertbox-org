"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useStore } from "zustand";
import { AnimateIcon } from "@animate-ui/react/icons";

import { coreStore } from "@/stores/core";
import { isSafeIframeHandle } from "@/lib/security/security";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageTransition } from "@/components/animate-ui/components/page-transition";
import { AutoHeight } from "@/components/animate-ui/primitives/effects/auto-height";
import { ArrowRight01 } from "@/components/animate-ui/icons/hugeicons/arrow-right-01";
import { ArrowLeft01 } from "@/components/animate-ui/icons/hugeicons/arrow-left-01";
import type { PaymentMethodType } from "@/types/profile.types";
import { usePublicProfile, type PaymentMethodItem } from "./context";
import { renderSlot } from "./slot";

const IFRAME_SANDBOX =
  "allow-scripts allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-modals allow-top-navigation-by-user-activation";

export interface ProfilePaymentTriggerProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  method: PaymentMethodItem;
  render?: React.ReactElement;
  children?:
    | React.ReactNode
    | ((state: {
        method: PaymentMethodItem;
        isSelected: boolean;
        select: () => void;
      }) => React.ReactNode);
}

export function ProfilePaymentTrigger({
  method,
  className,
  render,
  children,
  onClick,
  ...props
}: ProfilePaymentTriggerProps) {
  const { selectedMethod, selectMethod } = usePublicProfile();
  const isSelected = selectedMethod === method.id;
  const select = () => selectMethod(method.id);

  if (typeof children === "function") {
    return <>{children({ method, isSelected, select })}</>;
  }

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented) select();
  };

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-payment-trigger",
      "data-method": method.id,
      "data-selected": isSelected || undefined,
      onClick: handleClick,
      className,
      ...props,
    });
  }

  const Icon = method.icon;

  return (
    <AnimateIcon animateOnHover className="group w-full">
      <Button
        variant="outline"
        data-slot="profile-payment-trigger"
        data-method={method.id}
        data-selected={isSelected || undefined}
        className={cn(
          "p-3.5 w-full border border-border/80 bg-background/60 hover:bg-primary hover:text-primary-foreground hover:border-primary rounded-2xl font-semibold h-max flex items-center justify-start gap-3 transition-colors",
          className,
        )}
        onClick={handleClick}
        {...props}
      >
        {children ?? (
          <>
            {Icon && <Icon className="size-5 shrink-0" />}
            {method.logo && (
              <Image
                src={method.logo}
                alt={method.label}
                width={20}
                height={20}
                className="size-5 object-contain shrink-0"
              />
            )}
            <span>{method.label}</span>
            <ArrowRight01 className="ml-auto" />
          </>
        )}
      </Button>
    </AnimateIcon>
  );
}

export interface ProfilePaymentTitleProps extends React.ComponentProps<"h2"> {}

export function ProfilePaymentTitle({
  className,
  children,
  ...props
}: ProfilePaymentTitleProps) {
  const { selectedMethod } = usePublicProfile();
  const continueWith = useStore(
    coreStore,
    (s) => s.lang.data.app.profile.public_page.continue_with,
  );
  if (selectedMethod !== null) return null;

  return (
    <h2
      data-slot="profile-payment-title"
      className={cn(
        "w-full text-base sm:text-lg font-semibold text-foreground",
        className,
      )}
      {...props}
    >
      {children ?? continueWith}
    </h2>
  );
}

export interface ProfilePaymentListProps
  extends Omit<React.ComponentProps<"div">, "children"> {
  children?: (
    method: PaymentMethodItem,
    ctx: { isSelected: boolean; select: () => void },
  ) => React.ReactNode;
}

export function ProfilePaymentList({
  className,
  children,
  ...props
}: ProfilePaymentListProps) {
  const { activeMethods, selectedMethod, selectMethod } = usePublicProfile();
  if (selectedMethod !== null || activeMethods.length === 0) return null;

  return (
    <div
      data-slot="profile-payment-list"
      className={cn("w-full flex flex-col gap-1.5", className)}
      {...props}
    >
      {activeMethods.map((method) =>
        children ? (
          <React.Fragment key={method.id}>
            {children(method, {
              isSelected: selectedMethod === method.id,
              select: () => selectMethod(method.id),
            })}
          </React.Fragment>
        ) : (
          <ProfilePaymentTrigger key={method.id} method={method} />
        ),
      )}
    </div>
  );
}

export interface ProfilePaymentBackTriggerProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  render?: React.ReactElement;
  children?: React.ReactNode;
}

export function ProfilePaymentBackTrigger({
  className,
  render,
  children,
  onClick,
  ...props
}: ProfilePaymentBackTriggerProps) {
  const { selectedMethod, selectMethod } = usePublicProfile();
  const pp = useStore(coreStore, (s) => s.lang.data.app.profile.public_page);
  if (!selectedMethod) return null;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented) selectMethod(null);
  };

  if (render) {
    return renderSlot(render, {
      "data-slot": "profile-payment-back-trigger",
      onClick: handleClick,
      className,
      ...props,
    });
  }

  return (
    <AnimateIcon animateOnHover className="group w-full">
      <Button
        variant="secondary"
        data-slot="profile-payment-back-trigger"
        className={cn(
          "p-2 backdrop-blur-xl bg-secondary/40 w-max font-semibold h-max rounded-xl flex items-center justify-start gap-2.5",
          className,
        )}
        onClick={handleClick}
        {...props}
      >
        {children ?? (
          <>
            <ArrowLeft01 />
            {pp.select_other_method}
          </>
        )}
      </Button>
    </AnimateIcon>
  );
}

export interface ProfilePaymentEmbedProps {
  className?: string;
  renderCustom?: (method: PaymentMethodType) => React.ReactNode;
}

export function ProfilePaymentEmbed({
  className,
  renderCustom,
}: ProfilePaymentEmbedProps) {
  const { profile, selectedMethod } = usePublicProfile();
  if (!selectedMethod) return null;

  if (selectedMethod === "kofi" && isSafeIframeHandle(profile.kofiUsername)) {
    return (
      <iframe
        data-slot="profile-payment-embed"
        data-method="kofi"
        className={cn("w-full h-172 border-0 rounded-xl bg-white", className)}
        src={`https://ko-fi.com/${encodeURIComponent(profile.kofiUsername!)}/?hidefeed=true&widget=true&embed=true&preview=true`}
        title="Ko-fi"
        allow="payment"
        sandbox={IFRAME_SANDBOX}
        referrerPolicy="strict-origin-when-cross-origin"
        style={{ colorScheme: "light", scrollbarWidth: "thin" }}
        loading="lazy"
      />
    );
  }

  if (selectedMethod === "bmac" && isSafeIframeHandle(profile.bmacUsername)) {
    return (
      <iframe
        data-slot="profile-payment-embed"
        data-method="bmac"
        className={cn("w-full h-172 border-0 rounded-xl bg-white", className)}
        src={`https://buymeacoffee.com/widget/page/${encodeURIComponent(profile.bmacUsername!)}`}
        title="Buy Me a Coffee"
        allow="payment"
        sandbox={IFRAME_SANDBOX}
        referrerPolicy="strict-origin-when-cross-origin"
        style={{ colorScheme: "light", scrollbarWidth: "thin" }}
        loading="lazy"
      />
    );
  }

  return renderCustom ? <>{renderCustom(selectedMethod)}</> : null;
}

export function ProfilePaymentTerms({
  className,
  ...props
}: React.ComponentProps<"span">) {
  const pp = useStore(coreStore, (s) => s.lang.data.app.profile.public_page);
  return (
    <span
      data-slot="profile-payment-terms"
      className={cn(
        "text-xs text-muted-foreground text-center mt-4 block",
        className,
      )}
      {...props}
    >
      {pp.terms_prefix}
      <Link
        className="text-blue-500"
        href="https://law.ponlponl123.com/tos"
        target="_blank"
        rel="noopener noreferrer"
      >
        {pp.terms_link}
      </Link>
      {pp.terms_suffix}
    </span>
  );
}

export interface ProfilePaymentStageProps {
  className?: string;
  children: React.ReactNode;
}

export function ProfilePaymentStage({
  className,
  children,
}: ProfilePaymentStageProps) {
  const { selectedMethod } = usePublicProfile();
  return (
    <AutoHeight>
      <PageTransition
        contained
        effect="slide"
        pageKey={String(selectedMethod)}
        className="w-full bg-background/0 overflow-visible relative"
      >
        <div
          className={cn(
            "flex flex-col flex-1 min-w-0 items-center gap-3 w-full",
            className,
          )}
        >
          {children}
        </div>
      </PageTransition>
    </AutoHeight>
  );
}

export interface ProfilePaymentsProps extends React.ComponentProps<"div"> {}

export function ProfilePayments({
  className,
  children,
  ...props
}: ProfilePaymentsProps) {
  const { activeMethods } = usePublicProfile();
  if (activeMethods.length === 0) return null;

  return (
    <div data-slot="profile-payments" className={className} {...props}>
      {children ?? (
        <>
          <ProfilePaymentStage>
            <ProfilePaymentBackTrigger />
            <ProfilePaymentTitle />
            <ProfilePaymentList />
            <ProfilePaymentEmbed />
          </ProfilePaymentStage>
          <ProfilePaymentTerms />
        </>
      )}
    </div>
  );
}
